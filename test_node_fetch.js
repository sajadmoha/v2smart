import axios from 'axios';

const url = 'https://farm5ajdad.bigfarmlink.com/WA/1/locations';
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
        console.log('Status:', response.status);
        console.log('Data:', JSON.stringify(response.data).substring(0, 100));
    } catch (e) {
        console.error('Failed!');
        console.error('Error:', e.message);
        if (e.response) {
            console.error('Response Status:', e.response.status);
            console.error('Response Data:', e.response.data);
        }
    }
}

test();
