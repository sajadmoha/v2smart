import fetch from 'node-fetch';

async function testModes() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1/keyinfos";
    const authString = Buffer.from("admin:").toString('base64');

    const modes = [
        "", // No params
        "?mode=values",
        "?mode=value",
        "?mode=all",
        "?mode=full",
        "?mode=details",
        "?mode=active",
        "?mode=monitor",
        "?type=values",
        "?view=values",
        "?format=json"
    ];

    console.log("Testing keyinfos modes...\n");

    for (const m of modes) {
        const url = baseUrl + m;
        try {
            const res = await fetch(url, {
                headers: { 'Authorization': `Basic ${authString}` },
                timeout: 10000
            });
            console.log(`[${res.status}] ${m} (Size: ${res.headers.get('content-length') || 'unknown'})`);

            if (res.ok) {
                const text = await res.text();
                // Check if it has a 'Value' property
                const hasValue = text.includes('"Value":') || text.includes('"Val":') || text.includes('"v":');
                console.log(`   Has 'Value' key? ${hasValue}`);
                console.log(`   First 100 chars: ${text.substring(0, 100)}`);
            }
        } catch (e) {
            console.log(`[ERR] ${m}: ${e.message}`);
        }
    }
}

testModes();
