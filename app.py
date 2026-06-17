import time
import logging
import xml.etree.ElementTree as ET
from datetime import datetime
from threading import Lock
import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

# Set up logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "notes": [],
    "categories": [],
    "last_updated": None
}
cache_lock = Lock()
CACHE_TTL = 3600  # 1 hour in seconds

def generate_tweet_text(date, note_type, text_content, link):
    header = f"📢 #BigQuery Update ({date}) | {note_type}\n\n"
    hashtag = "\n\n#GoogleCloud #BigQuery"
    # Max length is 280. We need to save space for link (23 chars on Twitter usually, but we use the link string length to be safe)
    # Plus header, hashtag, and some spacing.
    max_desc_len = 280 - len(header) - len(hashtag) - len(link) - 4
    
    desc = text_content.strip()
    # Replace multiple whitespaces/newlines with a single space to save space
    desc = " ".join(desc.split())
    
    if len(desc) > max_desc_len:
        desc = desc[:max_desc_len - 3] + "..."
        
    return f"{header}{desc}\n\nRead more: {link}{hashtag}"

def fetch_and_parse_notes():
    logger.info("Fetching release notes from Google feed...")
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        logger.error(f"Error fetching feed: {e}")
        raise RuntimeError(f"Failed to fetch release notes feed: {e}")
        
    try:
        root = ET.fromstring(response.content)
    except Exception as e:
        logger.error(f"Error parsing XML: {e}")
        raise RuntimeError(f"Failed to parse XML: {e}")
        
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    releases = []
    categories_set = set()
    
    # Iterate through entries
    for entry in root.findall('atom:entry', ns):
        date_str = entry.find('atom:title', ns)
        date_str = date_str.text.strip() if date_str is not None else "Unknown Date"
        
        updated_elem = entry.find('atom:updated', ns)
        updated_str = updated_elem.text.strip() if updated_elem is not None else ""
        
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        link = link_elem.attrib.get('href') if link_elem is not None else "https://docs.cloud.google.com/bigquery/docs/release-notes"
        
        content_elem = entry.find('atom:content', ns)
        if content_elem is None or content_elem.text is None:
            continue
            
        html_content = content_elem.text
        soup = BeautifulSoup(html_content, 'html.parser')
        
        # Modify all links in the BeautifulSoup object
        for a in soup.find_all('a', href=True):
            href = a['href']
            if href.startswith('/'):
                a['href'] = f"https://cloud.google.com{href}"
            a['target'] = '_blank'
            a['rel'] = 'noopener noreferrer'
            
        # Group siblings by h3 tag
        # The structure is: <h3>Type</h3> followed by paragraphs/lists/etc.
        current_type = "Update"
        current_elements = []
        
        def save_release_item(note_type, elements):
            if not elements:
                return
            
            # Format content HTML
            raw_html = ''.join(str(el) for el in elements)
            
            # Clean and rewrite the parsed item html to soup
            item_soup = BeautifulSoup(raw_html, 'html.parser')
            
            # Get plain text for searching and tweeting
            plain_text = item_soup.get_text().strip()
            if not plain_text:
                return
            
            # Standardize note type name
            norm_type = note_type.title()
            categories_set.add(norm_type)
            
            tweet_text = generate_tweet_text(date_str, norm_type, plain_text, link)
            
            # Let's generate a unique ID for this specific note item for easy selection/reference
            import hashlib
            note_hash = hashlib.md5(plain_text.encode('utf-8')).hexdigest()[:8]
            note_id = f"{date_str.replace(' ', '_').replace(',', '')}_{norm_type}_{note_hash}"
            
            releases.append({
                'id': note_id,
                'date': date_str,
                'updated': updated_str,
                'link': link,
                'type': norm_type,
                'content_html': str(item_soup),
                'content_text': plain_text,
                'tweet_text': tweet_text
            })

        for child in soup.contents:
            if child.name == 'h3':
                # Save previous group
                save_release_item(current_type, current_elements)
                current_elements = []
                current_type = child.get_text().strip()
            elif child.name is not None or (isinstance(child, str) and child.strip()):
                current_elements.append(child)
                
        # Save the final group
        save_release_item(current_type, current_elements)
        
    return releases, sorted(list(categories_set))

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    with cache_lock:
        now = time.time()
        is_expired = cache['last_updated'] is None or (now - cache['last_updated'] > CACHE_TTL)
        
        if force_refresh or is_expired:
            try:
                releases, categories = fetch_and_parse_notes()
                cache['notes'] = releases
                cache['categories'] = categories
                cache['last_updated'] = now
                logger.info(f"Cache updated successfully with {len(releases)} items.")
            except Exception as e:
                logger.error(f"Error during refresh: {e}")
                if cache['notes']:
                    return jsonify({
                        'notes': cache['notes'],
                        'categories': cache['categories'],
                        'last_updated': cache['last_updated'],
                        'warning': f"Failed to refresh data: {str(e)}. Displaying cached data."
                    })
                return jsonify({'error': str(e)}), 500
                
        return jsonify({
            'notes': cache['notes'],
            'categories': cache['categories'],
            'last_updated': cache['last_updated']
        })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
