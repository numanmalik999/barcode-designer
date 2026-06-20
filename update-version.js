const fs = require('fs');
const path = require('path');

const packageJsonPath = path.join(__dirname, 'package.json');
const htmlPath = path.join(__dirname, 'index.html');

try {
    if (fs.existsSync(packageJsonPath)) {
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        const version = packageJson.version;

        if (fs.existsSync(htmlPath)) {
            let htmlContent = fs.readFileSync(htmlPath, 'utf8');
            // Replaces <span class="badge">vX.Y.Z</span>
            const regex = /<span class="badge">v[0-9]+\.[0-9]+(\.[0-9]+)?<\/span>/;
            if (regex.test(htmlContent)) {
                htmlContent = htmlContent.replace(regex, `<span class="badge">v${version}</span>`);
                fs.writeFileSync(htmlPath, htmlContent, 'utf8');
                console.log(`Successfully auto-updated index.html brand version to v${version}`);
            } else {
                console.warn('Could not find version badge span in index.html');
            }
        } else {
            console.error('index.html not found!');
        }
    } else {
        console.error('package.json not found!');
    }
} catch (err) {
    console.error('Failed to update version:', err);
}
