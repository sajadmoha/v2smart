import fetch from 'node-fetch';

async function debugPost() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1/values";
    const authString = Buffer.from("admin:").toString('base64');

    // Valid keys we found in keyinfos
    const keys = ["WaterTemperatureStatus0"];

    const payloads = [
        ["Array of Strings", JSON.stringify(keys)],
        ["Object with keys", JSON.stringify({ keys: keys })],
        ["Object with Names", JSON.stringify({ names: keys })],
        ["Array of Objects", JSON.stringify([{ Name: "WaterTemperatureStatus0" }])],
        ["Just String", '"WaterTemperatureStatus0"'],
        ["Empty Array", "[]"],
        ["Empty Object", "{}"]
    ];

    console.log(`Target: ${baseUrl}`);

    for (const [desc, body] of payloads) {
        console.log(`\n--- Testing ${desc} ---`);
        try {
            const res = await fetch(baseUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${authString}`,
                    'Content-Type': 'application/json'
                },
                body: body,
                timeout: 10000
            });
            console.log(`Status: ${res.status} ${res.statusText}`);
            const text = await res.text();
            console.log(`Body: ${text.substring(0, 500)}`);
        } catch (e) {
            console.log(`Error: ${e.message}`);
        }
    }
}

debugPost();
