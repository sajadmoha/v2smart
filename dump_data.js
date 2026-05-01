import fetch from 'node-fetch';
import fs from 'fs';

async function dumpJson() {
    const url = "https://farm5ajdad.bigfarmlink.com/WA/1/keyinfos?mode=values";
    const authString = Buffer.from("admin:").toString('base64');

    console.log(`Downloading from ${url}...`);

    try {
        const response = await fetch(url, {
            headers: {
                'Authorization': `Basic ${authString}`,
                'User-Agent': 'Mozilla/5.0'
            },
            timeout: 30000
        });

        if (!response.ok) {
            console.error(`Failed: ${response.status} ${response.statusText}`);
            return;
        }

        const data = await response.text();
        fs.writeFileSync('farm_dump.json', data);
        console.log(`Saved ${data.length} bytes to farm_dump.json`);

        // Quick analysis
        try {
            const json = JSON.parse(data);
            if (Array.isArray(json)) {
                // Find any item with a property that is a number and NOT in the standard metadata list
                const metadataKeys = ["Name", "Category", "DisplayName", "DisplayCategory", "DisplayGroup", "Description", "Unit", "Line", "ValueType", "Advanced", "Precision", "Min", "Max", "Address", "Id"];

                let foundValues = false;
                for (const item of json) {
                    const keys = Object.keys(item);
                    const unknownKeys = keys.filter(k => !metadataKeys.includes(k));

                    if (unknownKeys.length > 0) {
                        for (const k of unknownKeys) {
                            // Check if value is potentially a sensor reading (number)
                            if (typeof item[k] === 'number') {
                                console.log(`Found potential value: Key='${k}', Value=${item[k]}, Item=${item.Name}`);
                                foundValues = true;
                            }
                        }
                    }

                    // Also check specifically for "Value" or "val" even if we didn't filter keys
                    if (item.Value !== undefined) console.log(`[Explicit] Found 'Value': ${item.Value} in ${item.Name}`);
                    if (item.val !== undefined) console.log(`[Explicit] Found 'val': ${item.val} in ${item.Name}`);
                }

                if (!foundValues) {
                    console.log("No obvious numeric values found in extra keys.");
                }
            }
        } catch (e) {
            console.error("JSON parse error on dump:", e);
        }

    } catch (e) {
        console.error(e);
    }
}

dumpJson();
