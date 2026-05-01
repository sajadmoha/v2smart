import fetch from 'node-fetch';

async function testDirectKeys() {
    const baseUrl = "https://farm5ajdad.bigfarmlink.com/WA/1";
    const authString = Buffer.from("admin:").toString('base64');

    // variations
    const paths = [
        "/WaterTemperatureStatus0",
        "/WaterMeter24h1",
        "/Breeder/Water/WaterTemperatureStatus0",
        "/json/WaterTemperatureStatus0",
        "/get/WaterTemperatureStatus0",
        "/key/WaterTemperatureStatus0",
        "/Breeder",
        "/api/WaterTemperatureStatus0"
    ];

    console.log("Testing direct key access...\n");

    for (const p of paths) {
        const url = baseUrl + p;
        try {
            const res = await fetch(url, {
                headers: { 'Authorization': `Basic ${authString}` },
                timeout: 5000
            });
            console.log(`[${res.status}] ${p}`);
            if (res.ok) {
                console.log(`   ${(await res.text()).substring(0, 200)}`);
            }
        } catch (e) {
            console.log(`[ERR] ${p}: ${e.message}`);
        }
    }
}

testDirectKeys();
