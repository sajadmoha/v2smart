const axios = require('axios');

async function testFetch() {
    const url = 'http://192.168.24.17/WA/1/keyvalues?Name=Temperature';
    try {
        console.log(`Testing ${url}...`);
        const res = await axios.get(url, { timeout: 5000 });
        console.log('Success:', res.data);
    } catch (e) {
        console.error('Error:', e.message);
    }
}

testFetch();
