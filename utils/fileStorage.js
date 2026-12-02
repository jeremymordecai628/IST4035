const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');

// Read data/<filename>.json and return it as a list (empty list if the file is missing or empty)
function readData(filename) {
    const filePath = path.join(DATA_DIR, `${filename}.json`);

    if (!fs.existsSync(filePath)) {
        return [];
    }

    const content = fs.readFileSync(filePath, 'utf8');

    return content.trim() ? JSON.parse(content) : [];
}

// Save a list into data/<filename>.json
function writeData(filename, data) {
    const filePath = path.join(DATA_DIR, `${filename}.json`);

    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
    readData,
    writeData
};
