import axios from 'axios';

const url = 'https://bf41.bigfarmlink.com/WA/1/keyvalues?Name=Temperature+Humidity+CO2';
const auth = {
    username: 'admin',
    password: ''
};

async function test() {
    try {
        console.log(`Testing fetch to ${url}...`);
        const response = await axios.get(url, {
            auth,
            timeout: 10000,
            proxy: false
        });
        console.log('Success!');
        const data = response.data;
        if (Array.isArray(data)) {
            console.log(`Found ${data.length} items.`);
            // Group by location to see the unique strings
            const locations = [...new Set(data.map(i => i.Location))];
            console.log('Unique Locations:', locations);

            // Print first few items to see structure
            console.log('Sample Data Structure:', JSON.stringify(data[0], null, 2));

            // Print one sample per location
            locations.forEach(loc => {
                const sample = data.find(i => i.Location === loc && i.Keyinfo.Name === 'Temperature');
                if (sample) console.log(`Loc: ${loc} -> Temp: ${sample.Value}`);
            });
        }
    } catch (e) {
        console.error('Error:', e.message);
    }
}

test();
