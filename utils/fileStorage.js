const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');

function readData(filename) {
    const filePath = path.join(DATA_DIR, `${filename}.json`);

    if (!fs.existsSync(filePath)) {
        return [];
    }

    const content = fs.readFileSync(filePath, 'utf8');

    return content.trim() ? JSON.parse(content) : [];
}

module.exports = {
    readData
};

