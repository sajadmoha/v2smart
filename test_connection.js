async function testConnection() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const username = "admin";
    const password = "";

    // Manual Basic Auth Header
    const authString = Buffer.from(`${username}:${password}`).toString('base64');

    // 1. Inspect keyinfos specifically for 'WaterMeter24h1'
    const keyInfosUrl = baseUrl + "/keyinfos";
    console.log(`Checking metadata at: ${keyInfosUrl}`);

    try {
        const response = await fetch(keyInfosUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Basic ${authString}`,
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                //'Accept': 'application/json' 
            }
        });

        if (response.ok) {
            const data = await response.json();
            const target = data.find(i => i.Name === 'WaterMeter24h1');
            if (target) {
                console.log("WaterMeter24h1 Full Object:", JSON.stringify(target, null, 2));
                console.log("WaterMeter24h1 Keys:", Object.keys(target));
            } else {
                console.log("WaterMeter24h1 not found");
            }
        }
    } catch (e) {
        console.log("Metadata check failed:", e.message);
    }

    const candidates = [
        "/read",
        "/get",
        "/api/values",
        "/active",
        "/live",
        "/state",
        "/keyinfos?includeValues=true",
        "/keyinfos?mode=values"
    ];

    for (const subpath of candidates) {
        const fullUrl = baseUrl + subpath;
        console.log(`\nTesting: ${fullUrl}`);

        try {
            const response = await fetch(fullUrl, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${authString}`,
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                },
                signal: AbortSignal.timeout(5000)
            });
            console.log(`Status: ${response.status} ${response.statusText}`);
        } catch (error) {
            console.log(`Error: ${error.message}`);
        }
    }
}

testConnection();
