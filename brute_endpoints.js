import fetch from 'node-fetch';

async function bruteForceEndpoints() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const authString = Buffer.from("admin:").toString('base64');

    const endpoints = [
        "/keyinfos",
        "/keyinfos?mode=values",
        "/values",
        "/values/",
        "/get_values",
        "/allvalues",
        "/actualvalues",
        "/current_values",
        "/data",
        "/status",
        "/monitor",
        "/details",
        "/houses",
        "/read",
        "/read_all",
        "/values.json",
        "/data.json",
        "/api/values"
    ];

    console.log("Brute forcing BigFarmLink endpoints...\n");

    for (const ep of endpoints) {
        const url = baseUrl + ep;
        try {
            const start = Date.now();
            const res = await fetch(url, {
                headers: { 'Authorization': `Basic ${authString}` },
                timeout: 5000
            });
            const duration = Date.now() - start;
            console.log(`[${res.status}] ${ep} (${duration}ms)`);

            if (res.ok) {
                const text = await res.text();
                console.log(`   Length: ${text.length}`);
                if (text.length > 0 && text.length < 2000) {
                    console.log(`   Preview: ${text.substring(0, 500)}`);
                } else if (text.length >= 2000) {
                    console.log(`   Preview: ${text.substring(0, 200)}... (Large Content)`);
                    // Check if it's JSON and has values
                    try {
                        const json = JSON.parse(text);
                        const hasValue = text.includes('"Value"') || text.includes('"val"');
                        console.log(`   Is JSON: Yes, Has 'Value' field: ${hasValue}`);
                    } catch (e) { }
                }
            }
        } catch (e) {
            console.log(`[ERR] ${ep}: ${e.message}`);
        }
    }
}

bruteForceEndpoints();
