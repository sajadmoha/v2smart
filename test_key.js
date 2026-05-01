import fetch from 'node-fetch';

async function testSpecificKey() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const authString = Buffer.from("admin:").toString('base64');

    // We saw this key in the metadata
    const key = "WaterTemperatureStatus0";

    const variations = [
        `/values?name=${key}`,
        `/values/${key}`,
        `/value/${key}`,
        `/current?name=${key}`,
        `/status/${key}`,
        `/keyinfos?name=${key}&mode=values`,
        `/keyinfos/${key}?mode=values`
    ];

    console.log(`Testing variations for key: ${key}\n`);

    for (const v of variations) {
        const url = baseUrl + v;
        try {
            const res = await fetch(url, {
                headers: { 'Authorization': `Basic ${authString}` },
                timeout: 10000
            });
            console.log(`[${res.status}] ${v}`);
            if (res.ok) {
                const text = await res.text();
                console.log(`   Response: ${text.substring(0, 500)}`);
            }
        } catch (e) {
            console.log(`[ERR] ${v}: ${e.message}`);
        }
    }
}

testSpecificKey();
