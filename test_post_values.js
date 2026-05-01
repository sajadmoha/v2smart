import fetch from 'node-fetch';

async function testPostValues() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const authString = Buffer.from("admin:").toString('base64');

    // The items we want to read
    const keys = ["WaterTemperatureStatus0", "WaterMeter24h1"];

    const attempts = [
        { url: "/values", method: "POST", body: JSON.stringify(keys) },
        { url: "/values", method: "POST", body: JSON.stringify({ keys: keys }) },
        { url: "/values", method: "POST", body: JSON.stringify({ names: keys }) },
        { url: "/values", method: "GET" }, // Just in case
        { url: "/getvalues", method: "POST", body: JSON.stringify(keys) },
        { url: "/read", method: "POST", body: JSON.stringify(keys) },
        { url: "/api/values", method: "POST", body: JSON.stringify(keys) },
        // Try requesting keyinfos with POST (sometimes acts as filter)
        { url: "/keyinfos", method: "POST", body: JSON.stringify(keys) },
        { url: "/keyinfos?mode=values", method: "POST", body: JSON.stringify(keys) },
    ];

    console.log("Testing POST/GET variations for values...\n");

    for (const att of attempts) {
        const fullUrl = baseUrl + att.url;
        try {
            const opts = {
                method: att.method,
                headers: {
                    'Authorization': `Basic ${authString}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                timeout: 10000
            };
            if (att.body) opts.body = att.body;

            const res = await fetch(fullUrl, opts);
            console.log(`[${res.status}] ${att.method} ${att.url}`);

            if (res.ok) {
                const text = await res.text();
                console.log(`   Response: ${text.substring(0, 300)}`);
            }
        } catch (e) {
            console.log(`[ERR] ${att.method} ${att.url}: ${e.message}`);
        }
    }
}

testPostValues();
