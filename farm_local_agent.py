
import requests
import sqlite3
import time
import json
import os
from datetime import datetime

# --- CONFIGURATION ---
# The central dashboard URL
SERVER_URL = "http://localhost:5173" # Change to your actual server IP/URL
# Farm ID assigned in the central dashboard
FARM_ID = "YOUR_FARM_ID"
# JWT Token for authentication (you should manage this securely)
AUTH_TOKEN = "YOUR_AUTH_TOKEN"
# Local BigFarmNet Controller IP
BIG_FARM_NET_IP = "192.168.1.10"
# BigFarmNet Credentials
USERNAME = "admin"
PASSWORD = "password"

# SQLite DB for offline storage
DB_PATH = "offline_data.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS history 
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                  data TEXT, 
                  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP)''')
    conn.commit()
    conn.close()

def save_locally(data):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO history (data) VALUES (?)", (json.dumps(data),))
    conn.commit()
    conn.close()
    print(f"🕒 [OFFLINE] Data saved to local SQLite.")

def sync_data():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, data FROM history LIMIT 100")
    rows = c.fetchall()
    
    if not rows:
        conn.close()
        return False

    sync_payload = []
    ids_to_delete = []

    for row in rows:
        payload = json.loads(row[1])
        sync_payload.append(payload)
        ids_to_delete.append(row[0])

    try:
        headers = {'Authorization': f'Bearer {AUTH_TOKEN}', 'Content-Type': 'application/json'}
        response = requests.post(f"{SERVER_URL}/api/sync-offline-data", 
                               json={"farmId": FARM_ID, "historyData": sync_payload}, 
                               headers=headers, 
                               timeout=10)
        
        if response.status_code == 200:
            print(f"✅ [ONLINE] Synced {len(sync_payload)} records to central server.")
            # Remove synced records
            for row_id in ids_to_delete:
                c.execute("DELETE FROM history WHERE id=?", (row_id,))
            conn.commit()
            conn.close()
            return True
        else:
            print(f"❌ [ONLINE] Sync failed with status: {response.status_code}")
            conn.close()
            return False
    except Exception as e:
        print(f"❌ [ONLINE] Server unreachable: {str(e)}")
        conn.close()
        return False

def fetch_from_controller():
    # This mimics the Node.js fetchAndParseFarmData logic
    url = f"http://{BIG_FARM_NET_IP}/WA/1/keyvalues?Name=Temperature+Humidity+CO2+Pressure"
    try:
        response = requests.get(url, auth=(USERNAME, PASSWORD), timeout=10)
        if response.status_code == 200:
            # Simple mapping to our history schema
            return {
                "timestamp": datetime.now().isoformat(),
                "hour": datetime.now().strftime("%H:%M"),
                "temp": 0.0, # You should parse the XML/JSON here
                "humidity": 0.0,
                "co2": 0.0,
                "houseId": "H1" # Placeholder
            }
    except:
        return None

def main():
    init_db()
    print("🚀 [Sahara Local Agent] Started. Monitoring connectivity...")
    
    while True:
        # 1. Fetch data from farm controller
        data = fetch_from_controller()
        
        if data:
            # 2. Try to sync or save locally
            save_locally(data)
        
        # 3. Always try to flush local storage to server
        sync_data()
        
        # Wait for 1 minute before next poll
        time.sleep(60)

if __name__ == "__main__":
    main()
