async function testValuesMode() {
    const url = "https://farm5ajdad.bigfarmlink.com/WA/1/keyinfos?mode=values";
    const username = "admin";
    const password = "";

    const authString = Buffer.from(`${username}:${password}`).toString('base64');

    console.log(`Testing: ${url}\n`);

    try {
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Basic ${authString}`,
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            }
        });

        console.log(`Status: ${response.status} ${response.statusText}`);

        if (response.ok) {
            const text = await response.text();
            const data = JSON.parse(text);

            console.log(`\nData Type: ${Array.isArray(data) ? 'Array' : typeof data}`);
            console.log(`Length: ${Array.isArray(data) ? data.length : 'N/A'}`);

            if (Array.isArray(data) && data.length > 0) {
                console.log("\nFirst Item Keys:", Object.keys(data[0]));
                console.log("\nFirst 3 Items:");
                console.log(JSON.stringify(data.slice(0, 3), null, 2));

                // Look for temperature
                const tempItem = data.find(i =>
                    (i.Name && i.Name.toLowerCase().includes('temp')) ||
                    (i.DisplayName && i.DisplayName.toLowerCase().includes('temp'))
                );
                if (tempItem) {
                    console.log("\n=== TEMPERATURE ITEM ===");
                    console.log(JSON.stringify(tempItem, null, 2));
                }

                // Look for humidity
                const humItem = data.find(i =>
                    (i.Name && i.Name.toLowerCase().includes('hum')) ||
                    (i.DisplayName && i.DisplayName.toLowerCase().includes('hum'))
                );
                if (humItem) {
                    console.log("\n=== HUMIDITY ITEM ===");
                    console.log(JSON.stringify(humItem, null, 2));
                }

                // Look for CO2
                const co2Item = data.find(i =>
                    (i.Name && (i.Name === 'CO2' || i.Name.toLowerCase().includes('co2')))
                );
                if (co2Item) {
                    console.log("\n=== CO2 ITEM ===");
                    console.log(JSON.stringify(co2Item, null, 2));
                }
            }
        }
    } catch (error) {
        console.error("Error:", error.message);
    }
}

testValuesMode();
