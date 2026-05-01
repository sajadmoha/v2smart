import fetch from 'node-fetch';

async function verifyConnection() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const targetUrl = baseUrl + "/keyinfos?mode=values";

    console.log("---------------------------------------------------");
    console.log(`Testing Connection to: ${targetUrl}`);
    console.log("---------------------------------------------------");

    const username = "admin";
    const password = "";
    const authString = Buffer.from(`${username}:${password}`).toString('base64');

    try {
        const response = await fetch(targetUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Basic ${authString}`,
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 20000
        });

        console.log(`Response Status: ${response.status} ${response.statusText}`);

        if (response.ok) {
            const text = await response.text();
            try {
                const json = JSON.parse(text);
                if (Array.isArray(json)) {
                    console.log(`Total Items: ${json.length}`);

                    const standardKeys = ['Name', 'Category', 'DisplayName', 'DisplayCategory', 'DisplayGroup', 'Description', 'Unit', 'Line', 'ValueType', 'Advanced', 'Precision'];

                    // Look for ANY item that has a key NOT in the standard list
                    const itemWithExtra = json.find(item => Object.keys(item).some(k => !standardKeys.includes(k)));

                    if (itemWithExtra) {
                        console.log("\n--- FOUND ITEM WITH ADDITIONAL KEYS ---");
                        console.log("Keys:", Object.keys(itemWithExtra));
                        console.log(JSON.stringify(itemWithExtra, null, 2));
                    } else {
                        console.log("\n❌ All 5000+ items only contain standard metadata keys. No live values found in keyinfos?mode=values.");
                    }
                }
            } catch (e) {
                console.log("❌ JSON Parse Error:", e.message);
            }
        }
    } catch (error) {
        console.log("❌ Error:", error.message);
    }

    // Try alternate endpoint: /values/
    const altUrl = "https://farm5ajdad.bigfarmlink.com/WA/1/values/";
    console.log(`\nTesting: ${altUrl}`);
    try {
        const res = await fetch(altUrl, {
            headers: { 'Authorization': `Basic ${authString}` },
            timeout: 10000
        });
        console.log(`Status: ${res.status}`);
        if (res.ok) console.log("Response:", (await res.text()).substring(0, 200));
    } catch (e) { }
}

verifyConnection();
