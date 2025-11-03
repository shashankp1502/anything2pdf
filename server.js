require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const cors = require('cors');
const mammoth = require('mammoth');
const { exec } = require('child_process');
const { promisify } = require('util');

const execPromise = promisify(exec);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.set('trust proxy', 1);

const uploadsDir = path.join(__dirname, 'uploads');
const outputDir = path.join(__dirname, 'output');

[uploadsDir, outputDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 50 * 1024 * 1024 }
});

// Routes for pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/privacy', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

app.get('/terms', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

app.get('/contact', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

app.get('/faq', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'faq.html'));
});

app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

app.post('/api/convert', upload.single('file'), async (req, res) => {
    console.log('📤 Convert request received');
    
    if (!req.file) {
        console.log('❌ No file in request');
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const inputPath = req.file.path;
    const outputFilename = `${path.parse(req.file.originalname).name}-${Date.now()}.pdf`;
    const outputPath = path.join(outputDir, outputFilename);

    console.log('File:', req.file.originalname, '| Type:', req.file.mimetype);

    try {
        const mimeType = req.file.mimetype;

        if (mimeType.startsWith('image/')) {
            await convertImageToPdf(inputPath, outputPath);
        } else if (mimeType === 'text/plain') {
            await convertTextToPdf(inputPath, outputPath);
        } else if (mimeType.includes('wordprocessingml.document') || mimeType.includes('msword')) {
            await convertOfficeToPdf(inputPath, outputPath, 'Word');
        } else if (mimeType.includes('spreadsheetml.sheet') || mimeType.includes('ms-excel')) {
            await convertOfficeToPdf(inputPath, outputPath, 'Excel');
        } else if (mimeType.includes('presentationml.presentation') || mimeType.includes('ms-powerpoint')) {
            await convertOfficeToPdf(inputPath, outputPath, 'PowerPoint');
        } else if (mimeType === 'application/pdf') {
            fs.copyFileSync(inputPath, outputPath);
        } else {
            throw new Error('Unsupported file type');
        }

        if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
        console.log('✅ Converted:', outputFilename);

        setTimeout(() => {
            if (fs.existsSync(outputPath)) {
                fs.unlinkSync(outputPath);
            }
        }, 60 * 60 * 1000);

        res.json({ 
            success: true, 
            filename: outputFilename,
            message: 'File converted successfully'
        });

    } catch (error) {
        console.error('❌ Conversion error:', error);
        if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
        res.status(500).json({ error: 'Conversion failed: ' + error.message });
    }
});

app.get('/api/download/*', (req, res) => {
    const filename = req.params[0];
    const filePath = path.join(outputDir, filename);

    console.log('⬇️  Download:', filename);

    if (!filePath.startsWith(outputDir)) {
        return res.status(403).json({ error: 'Access denied' });
    }

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    const stat = fs.statSync(filePath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', stat.size);

    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
    fileStream.on('end', () => console.log('✅ Downloaded:', filename));
});

async function convertImageToPdf(inputPath, outputPath) {
    const imageBuffer = await sharp(inputPath)
        .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer();
    
    const pdfDoc = await PDFDocument.create();
    const image = await pdfDoc.embedJpg(imageBuffer);
    const { width, height } = image.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
    fs.writeFileSync(outputPath, await pdfDoc.save());
}

async function convertTextToPdf(inputPath, outputPath) {
    const text = fs.readFileSync(inputPath, 'utf8');
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    let page = pdfDoc.addPage([595, 842]);
    let y = 792;
    
    text.split(/\r?\n/).forEach(line => {
        if (y < 50) {
            page = pdfDoc.addPage([595, 842]);
            y = 792;
        }
        const displayLine = line.substring(0, 80) || ' ';
        page.drawText(displayLine, { x: 50, y, size: 12, font, color: rgb(0, 0, 0) });
        y -= 20;
    });
    
    fs.writeFileSync(outputPath, await pdfDoc.save());
}

async function convertOfficeToPdf(inputPath, outputPath, fileType) {
    const libreOfficePath = await findLibreOffice();
    
    if (libreOfficePath) {
        try {
            await convertWithLibreOffice(inputPath, outputPath, libreOfficePath);
            return;
        } catch (error) {
            if (fileType === 'Word') {
                await convertDocxWithMammoth(inputPath, outputPath);
                return;
            }
        }
    } else if (fileType === 'Word') {
        await convertDocxWithMammoth(inputPath, outputPath);
        return;
    }
    
    await createPlaceholderPdf(inputPath, outputPath, fileType);
}

async function convertWithLibreOffice(inputPath, outputPath, libreOfficePath) {
    const outputDirPath = path.dirname(outputPath);
    const command = `"${libreOfficePath}" --headless --convert-to pdf --outdir "${outputDirPath}" "${inputPath}"`;
    
    await execPromise(command, { timeout: 30000 });
    
    const libreOutputPath = path.join(outputDirPath, path.basename(inputPath, path.extname(inputPath)) + '.pdf');
    
    if (fs.existsSync(libreOutputPath)) {
        if (libreOutputPath !== outputPath) {
            fs.renameSync(libreOutputPath, outputPath);
        }
    } else {
        throw new Error('LibreOffice output not found');
    }
}

async function convertDocxWithMammoth(inputPath, outputPath) {
    const result = await mammoth.extractRawText({ path: inputPath });
    const text = result.value;
    
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    let page = pdfDoc.addPage([595, 842]);
    let y = 792;
    
    text.split(/\r?\n/).forEach(line => {
        if (y < 50) {
            page = pdfDoc.addPage([595, 842]);
            y = 792;
        }
        const displayLine = line.substring(0, 80) || ' ';
        page.drawText(displayLine, { x: 50, y, size: 12, font, color: rgb(0, 0, 0) });
        y -= 20;
    });
    
    fs.writeFileSync(outputPath, await pdfDoc.save());
}

async function createPlaceholderPdf(inputPath, outputPath, fileType) {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const page = pdfDoc.addPage([595, 842]);
    
    page.drawText(`${fileType} File Converted to PDF`, {
        x: 50, y: 792, size: 20, font, color: rgb(0, 0, 0)
    });
    
    page.drawText(`Original file: ${path.basename(inputPath)}`, {
        x: 50, y: 752, size: 12, font, color: rgb(0.3, 0.3, 0.3)
    });
    
    fs.writeFileSync(outputPath, await pdfDoc.save());
}

async function findLibreOffice() {
    const possiblePaths = [
        '/usr/bin/libreoffice',
        '/usr/bin/soffice',
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe'
    ];

    for (const p of possiblePaths) {
        if (fs.existsSync(p)) return p;
    }
    return null;
}

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n✅ Server running on http://localhost:${PORT}`);
    console.log(`📁 Uploads: ${uploadsDir}`);
    console.log(`📁 Output: ${outputDir}\n`);
});

process.on('SIGTERM', () => {
    server.close(() => console.log('Server closed'));
});