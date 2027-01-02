const fs = require('fs');
const path = require('path');
const htmlMinifier = require('html-minifier-terser');
const CleanCSS = require('clean-css');
const Terser = require('terser');

const homepageData = require('./src/homepage.js');
const pagesData = require('./src/pages-data.js');
const enhanceImageTool = require('./src/tools/image-tool-experience.js');
const enhancePdfTool = require('./src/tools/pdf-tool-experience.js');
const enhanceCalculatorTool = require('./src/tools/calculator-tool-experience.js');

const categories = require('./src/tools/categories.js');
const tools = [];

// Dynamically load all tool files
const toolsDir = path.join(__dirname, 'src', 'tools');
const toolFiles = fs.readdirSync(toolsDir).filter(f => f.endsWith('-tools.js'));
for (const file of toolFiles) {
    const categoryTools = require(path.join(toolsDir, file));
    tools.push(...categoryTools);
}

// Read components
const headerComponent = fs.readFileSync(path.join(__dirname, 'components', 'header.html'), 'utf8');
const footerComponent = fs.readFileSync(path.join(__dirname, 'components', 'footer.html'), 'utf8');
const homepageFooterComponent = fs.readFileSync(path.join(__dirname, 'components', 'homepage-footer.html'), 'utf8');
const sidebarComponent = fs.readFileSync(path.join(__dirname, 'components', 'sidebar.html'), 'utf8');
const adsTop = fs.readFileSync(path.join(__dirname, 'components', 'adsense-top.html'), 'utf8');
const adsMid = fs.readFileSync(path.join(__dirname, 'components', 'adsense-mid.html'), 'utf8');
const adsSidebar = fs.readFileSync(path.join(__dirname, 'components', 'adsense-sidebar.html'), 'utf8');
const adsBottom = fs.readFileSync(path.join(__dirname, 'components', 'adsense-bottom.html'), 'utf8');

const sidebarWithAds = sidebarComponent.replace('<!-- ADSENSE_SIDEBAR -->', adsSidebar);
const baseUrl = 'https://toolverse.codes';
const canonicalHostRedirectSnippet = `
    <script>
      (function(){
        var host = window.location.hostname.toLowerCase();
        if (host === 'manav193.github.io' || host === 'www.toolverse.codes' || host === 'tool-verse-theta.vercel.app') {
          var cleanPath = window.location.pathname.replace(/^\\/ToolVerse(?=\\/|$)/i, '') || '/';
          if (cleanPath === '/index.html') cleanPath = '/';
          window.location.replace('${baseUrl}' + cleanPath + window.location.search + window.location.hash);
        }
      })();
    </script>`;
const googleTagHeadSnippet = `
    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=GTM-TDHLQZ3Z"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'GTM-TDHLQZ3Z');
    </script>`;

const normalizeFaqs = (faqs = []) => faqs
    .map(faq => ({ q: faq.q || faq.question, a: faq.a || faq.answer }))
    .filter(faq => typeof faq.q === 'string' && faq.q.trim() && typeof faq.a === 'string' && faq.a.trim());

const escapeHtml = (value = '') => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getToolWorkspaceVariant = (tool) => {
    const markup = tool.toolHTML || '';
    if (/<canvas\b/i.test(markup)) return 'canvas';
    if (/type=["']file["']/i.test(markup)) return 'upload';
    if (tool.category === 'developer') return 'code';
    if (tool.category === 'calculator' || tool.category === 'student') return 'calculator';
    if (/grid-2/i.test(markup)) return 'split';
    return 'standard';
};

const getCanonicalCategorySlug = (tool) => {
    const category = categories.find(candidate => candidate.slug === tool.category || candidate.name === tool.category || candidate.name === tool.categoryName);
    return category ? category.slug : String(tool.category || 'utility').toLowerCase().replace(/[^a-z0-9]+/g, '-');
};

const normalizeToolPageDefinition = (tool) => {
    const category = categories.find(candidate => candidate.slug === tool.category || candidate.name === tool.category || candidate.name === tool.categoryName);
    const name = tool.name || tool.title;
    const description = tool.shortDesc || tool.description;
    const categoryName = tool.categoryName || (category && category.name) || tool.category;
    const rawIcon = String(tool.icon || '').trim();
    const icon = !rawIcon || /\bfa(?:s|r|b|l|d)?\b|fa-|undefined|null/i.test(rawIcon) ? ((category && category.icon) || '🔧') : rawIcon;
    const baseTitle = tool.metaTitle ? String(tool.metaTitle).trim() : `${name} - Free Online Tool | ToolVerse`;
    const metaTitle = /toolverse/i.test(baseTitle) ? baseTitle : `${baseTitle} | ToolVerse`;
    return {
        ...tool,
        name,
        categoryName,
        icon,
        shortDesc: description,
        metaTitle,
        metaDescription: tool.metaDescription || `${description} Runs fast and privately in your browser.`,
        keywords: tool.keywords || []
    };
};

const asStringArray = (value) => {
    if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
    if (typeof value === 'string') return value.split(',').map(item => item.trim()).filter(Boolean);
    return [];
};

const buildFederationArtifacts = () => {
    const toolKnowledge = tools.map(rawTool => {
        const tool = normalizeToolPageDefinition(rawTool);
        const factualCopy = [tool.shortDesc, ...asStringArray(tool.features), ...asStringArray(tool.benefits)].join(' ');
        const processingMode = /(?:client-side|local processing|in your browser|never (?:sent|uploaded))/i.test(factualCopy)
            ? 'local'
            : 'unspecified';
        return {
            id: tool.slug,
            name: tool.name,
            category: getCanonicalCategorySlug(tool),
            description: tool.shortDesc,
            route: `tools/${tool.slug}.html`,
            keywords: asStringArray(tool.keywords),
            acceptedFormats: asStringArray(tool.acceptedFormats),
            outputFormats: asStringArray(tool.outputFormats),
            processingMode,
            capabilities: asStringArray(tool.capabilities).length ? asStringArray(tool.capabilities) : asStringArray(tool.features),
            limitations: asStringArray(tool.limitations)
        };
    });
    return {
        manifest: {
            id: 'toolverse', name: 'ToolVerse', version: '1.0.0', type: 'utility-module',
            description: `${toolKnowledge.length} private browser-powered utilities for everyday work.`,
            icon: 'icons/icon-192x192.png', entry: 'index.html', knowledge: 'toolverse-knowledge.json', status: 'stable',
            capabilities: ['image utilities', 'PDF utilities', 'text utilities', 'developer utilities', 'calculators'],
            keywords: ['browser tools', 'compress image', 'merge PDF', 'calculators'],
            relatedModules: ['arcade-os', 'nimo'],
            navigation: { backToArcade: 'host:arcade-os', openModule: 'index.html', askNimo: 'host:nimo' }
        },
        knowledge: { version: '1.0.0', module: 'toolverse', tools: toolKnowledge }
    };
};

const enhanceToolMarkup = (markup = '') => {
    let enhanced = markup
        .replace(/#f8fafc/gi, 'var(--bg)')
        .replace(/#f1f5f9/gi, 'var(--bg)')
        .replace(/#e2e8f0/gi, 'var(--border)')
        .replace(/#0f172a/gi, 'var(--text)')
        .replace(/#475569/gi, 'var(--text-secondary)')
        .replace(/#64748b/gi, 'var(--text-secondary)');

    enhanced = enhanced.replace(
        /<label(?![^>]*\bfor=)([^>]*)>([\s\S]*?)<\/label>\s*(<(?:input|textarea|select)\b[^>]*\bid=["']([^"']+)["'][^>]*>)/gi,
        (_match, labelAttributes, labelText, control, controlId) =>
            `<label for="${controlId}"${labelAttributes}>${labelText}</label>${control}`
    );

    enhanced = enhanced.replace(/<(input|textarea|select)\b([^>]*)>/gi, (match, tag, attributes) => {
        if (/type=["']hidden["']/i.test(attributes) || /aria-(?:label|labelledby)=/i.test(attributes)) return match;
        const idMatch = attributes.match(/\bid=["']([^"']+)["']/i);
        if (!idMatch) return match;
        const controlId = idMatch[1];
        if (new RegExp(`<label[^>]*\\bfor=["']${controlId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(enhanced)) return match;
        const placeholderMatch = attributes.match(/\bplaceholder=["']([^"']+)["']/i);
        const fallbackLabel = controlId.replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
        const label = (placeholderMatch ? placeholderMatch[1] : fallbackLabel).replace(/\s*\.\.\.\s*$/, '');
        return `<${tag}${attributes} aria-label="${label.replace(/"/g, '&quot;')}">`;
    });

    enhanced = enhanced.replace(/<(span|div)([^>]*\bid=["'][^"']*(?:status|error|message)[^"']*["'][^>]*)>/gi, (match, tag, attributes) => {
        if (/aria-live=/i.test(attributes)) return match;
        return `<${tag}${attributes} role="status" aria-live="polite">`;
    });

    enhanced = enhanced.replace(/<div([^>]*\bclass=["'][^"']*\bdrop-zone\b[^"']*["'][^>]*)>/gi, (match, attributes) => {
        if (/aria-label=/i.test(attributes)) return match;
        return `<div${attributes} role="region" aria-label="File upload area">`;
    });

    return enhanced;
};

// Ensure directories exist
['tools', 'pages', 'icons'].forEach(dir => {
    if (!fs.existsSync(path.join(__dirname, dir))) {
        fs.mkdirSync(path.join(__dirname, dir));
    }
});

const minifyHTML = async (html) => {
    try {
        return await htmlMinifier.minify(html, {
            collapseWhitespace: true,
            removeComments: true,
            minifyCSS: true,
            minifyJS: true,
            removeAttributeQuotes: false
        });
    } catch(e) {
        console.error("Minify error", e);
        return html;
    }
};

const writeGeneratedFile = async (filePath, content, attempts = 6) => {
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            fs.writeFileSync(filePath, content);
            return;
        } catch (error) {
            const retryable = ['UNKNOWN', 'EBUSY', 'EPERM'].includes(error.code);
            if (!retryable || attempt === attempts) throw error;
            await new Promise(resolve => setTimeout(resolve, attempt * 80));
        }
    }
};

const buildToolPage = async (tool) => {
    if (enhanceCalculatorTool.supports(tool.slug)) {
        tool = enhanceCalculatorTool(tool);
    }
    if (tool.category === 'image' || tool.category === 'Image Tools' || tool.categoryName === 'Image Tools') {
        tool = enhanceImageTool(tool);
    }
    if (tool.category === 'pdf' || tool.category === 'PDF Tools' || tool.categoryName === 'PDF Tools') {
        tool = enhancePdfTool(tool);
    }
    tool = normalizeToolPageDefinition(tool);
    const parsedFaqs = normalizeFaqs(tool.faqs);
    const validFaqs = parsedFaqs.length > 0 ? parsedFaqs : [
        { q: `Is ${tool.name} free and private?`, a: `Yes. ${tool.name} runs locally in your browser with no file uploads or account required.` },
        { q: `How do I use ${tool.name}?`, a: `${tool.shortDesc} Open the tool workspace above, provide your input, and get instant results.` }
    ];
    const workspaceVariant = getToolWorkspaceVariant(tool);
    const categorySlug = getCanonicalCategorySlug(tool);
    const hasHowTo = Array.isArray(tool.howToUse) && tool.howToUse.length > 0;
    const hasFaqs = validFaqs.length > 0;
    const factualCopy = [tool.metaDescription, ...(tool.features || []), ...(tool.benefits || []), ...validFaqs.flatMap(faq => [faq.q, faq.a])].join(' ');
    const supportsLocalProcessingNote = /(?:process(?:ed|ing|es)? (?:directly |entirely )?(?:locally|in your browser)|client-side processing|happens locally|never (?:sent|uploaded)|no (?:file )?upload)/i.test(factualCopy);
    // Generate Breadcrumb schema
    const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${baseUrl}/` },
            { "@type": "ListItem", "position": 2, "name": tool.categoryName, "item": `${baseUrl}/#${categorySlug}` },
            { "@type": "ListItem", "position": 3, "name": tool.name, "item": `${baseUrl}/tools/${tool.slug}.html` }
        ]
    };

    // Generate SoftwareApplication schema
    const softwareAppSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": tool.name,
        "url": `${baseUrl}/tools/${tool.slug}.html`,
        "operatingSystem": "Any",
        "applicationCategory": "BrowserApplication",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
        "description": tool.shortDesc,
        ...(asStringArray(tool.keywords).length ? { "keywords": asStringArray(tool.keywords).join(', ') } : {}),
        ...(asStringArray(tool.features).length ? { "featureList": asStringArray(tool.features) } : {})
    };

    // Generate FAQ Schema
    const faqSchema = validFaqs.length > 0 ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": validFaqs.map(faq => ({
            "@type": "Question",
            "name": faq.q,
            "acceptedAnswer": { "@type": "Answer", "text": faq.a }
        }))
    } : null;

    let schemasHTML = `
    <script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(softwareAppSchema)}</script>`;
    if (faqSchema) schemasHTML += `\n    <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`;

    let libraryScripts = '';
    const needsPdfLib = ['merge-pdf', 'split-pdf', 'optimize-pdf', 'jpg-to-pdf', 'rotate-pdf', 'delete-pdf-pages', 'extract-pdf-pages', 'watermark-pdf', 'add-page-numbers'];
    if (needsPdfLib.includes(tool.slug) || tool.slug === 'pdf-to-jpg') {
        libraryScripts += `\n    <script src="https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js"></script>`;
    }
    if (tool.slug === 'pdf-to-jpg') {
        libraryScripts += `\n    <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>`;
        libraryScripts += `\n    <script>pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';</script>`;
    }
    if (tool.slug === 'crop-image') {
        libraryScripts += `\n    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.css">`;
        libraryScripts += `\n    <script src="https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.js"></script>`;
    }
    if (['html-formatter', 'css-formatter', 'javascript-formatter'].includes(tool.slug)) {
        libraryScripts += `\n    <script src="https://unpkg.com/prettier@3.0.3/standalone.js"></script>`;
        if (tool.slug === 'html-formatter') {
            libraryScripts += `\n    <script src="https://unpkg.com/prettier@3.0.3/plugins/html.js"></script>`;
        }
        if (tool.slug === 'css-formatter') {
            libraryScripts += `\n    <script src="https://unpkg.com/prettier@3.0.3/plugins/postcss.js"></script>`;
        }
        if (tool.slug === 'javascript-formatter') {
            libraryScripts += `\n    <script src="https://unpkg.com/prettier@3.0.3/plugins/estree.js"></script>`;
            libraryScripts += `\n    <script src="https://unpkg.com/prettier@3.0.3/plugins/babel.js"></script>`;
        }
    }
    if (tool.slug === 'sql-formatter') {
        libraryScripts += `\n    <script src="https://unpkg.com/sql-formatter@15.0.2/dist/sql-formatter.min.js"></script>`;
    }
    if (tool.slug === 'javascript-minifier') {
        libraryScripts += `\n    <script src="https://cdn.jsdelivr.net/npm/terser@5.19.2/dist/bundle.min.js"></script>`;
    }
    if (tool.slug === 'hash-generator') {
        libraryScripts += `\n    <script src="https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.1.1/crypto-js.min.js"></script>`;
    }
    if (tool.slug === 'qr-code-generator') {
        libraryScripts += `\n    <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>`;
    }
    if (tool.slug === 'barcode-generator') {
        libraryScripts += `\n    <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>`;
    }

    // PWA & Preload
    const headExtra = `
    <link rel="manifest" href="../manifest.json">
    <meta name="theme-color" content="#ffffff">
    <meta property="og:title" content="${tool.metaTitle}">
    <meta property="og:description" content="${tool.metaDescription}">
    <meta property="og:url" content="${baseUrl}/tools/${tool.slug}.html">
    <meta property="og:site_name" content="ToolVerse">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${tool.metaTitle}">
    <meta name="twitter:description" content="${tool.metaDescription}">
    <link rel="canonical" href="${baseUrl}/tools/${tool.slug}.html">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    ${libraryScripts}
    ${schemasHTML}
    `;

    // Enhance shared semantics and theme compatibility without changing tool IDs or scripts.
    let toolHtmlContent = enhanceToolMarkup(tool.toolHTML);
    
    // Add utility actions only when the tool definition does not already provide them.
    if (!/class=["'][^"']*\b(?:tool-actions|tool-footer)\b/i.test(toolHtmlContent)) {
        toolHtmlContent += `
        <div class="tool-actions tool-utility-actions">
            <button class="btn btn-secondary btn-sm" onclick="window.copyToClipboard('${baseUrl}/tools/${tool.slug}.html')">🔗 Copy URL</button>
            <a href="https://twitter.com/intent/tweet?url=${baseUrl}/tools/${tool.slug}.html&text=Check out this free ${tool.name} tool!" target="_blank" class="btn btn-secondary btn-sm" aria-label="Share on Twitter">🐦 Twitter</a>
            <a href="https://www.facebook.com/sharer/sharer.php?u=${baseUrl}/tools/${tool.slug}.html" target="_blank" class="btn btn-secondary btn-sm" aria-label="Share on Facebook">📘 Facebook</a>
            <button class="btn btn-ghost btn-sm tool-report-action" onclick="window.showToast('Issue reported. Thank you!', 'success')">⚠️ Report Issue</button>
        </div>`;
    }

    let benefitsHTML = '';
    if (tool.benefits && tool.benefits.length > 0) {
        benefitsHTML = `<div class="tool-info-section">
            <h3>Key Benefits</h3>
            <ul class="features-list">
                ${tool.benefits.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
            </ul>
        </div>`;
    }

    const relatedTools = [
        ...(tool.relatedSlugs || []).map(slug => tools.find(candidate => candidate.slug === slug)),
        ...tools.filter(candidate => getCanonicalCategorySlug(candidate) === categorySlug && candidate.slug !== tool.slug)
    ].filter((candidate, index, candidates) => candidate && candidate.slug !== tool.slug && candidates.findIndex(item => item && item.slug === candidate.slug) === index)
        .slice(0, 4)
        .map(normalizeToolPageDefinition);

    const relatedHTML = relatedTools.length > 0 ? `<section class="related-tools" aria-labelledby="related-tools-title">
        <div class="supporting-section-heading">
            <p class="tool-section-kicker">Keep working</p>
            <h2 id="related-tools-title">Related tools</h2>
        </div>
        <div class="related-tools-grid">
            ${relatedTools.map(relatedTool => `<a href="${relatedTool.slug}.html" class="related-tool-link">
                <span class="related-tool-category">${escapeHtml(relatedTool.categoryName)}</span>
                <h3>${escapeHtml(relatedTool.name)}</h3>
                <p>${escapeHtml(relatedTool.shortDesc)}</p>
                <span class="related-tool-action" aria-hidden="true">Open tool <span>→</span></span>
            </a>`).join('')}
        </div>
    </section>` : '';

    let html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>${canonicalHostRedirectSnippet}${googleTagHeadSnippet}
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${tool.metaTitle}</title>
    <meta name="description" content="${tool.metaDescription}">
    <meta name="keywords" content="${tool.keywords}">
    <meta name="robots" content="index, follow">
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="../css/adaptive-ui.css">
    <link rel="stylesheet" href="../css/forged-system.css">
    ${headExtra}
</head>
<body class="tool-page tool-page--${categorySlug} tool-page--${workspaceVariant}" data-forge-interface>
    ${headerComponent.replace(/\{\{BASE_URL\}\}/g, '..').replace(/\{\{SITE_NAME\}\}/g, 'ToolVerse')}
    
    <section class="tool-hero" aria-labelledby="tool-page-title">
        <div class="container tool-intro">
            <nav class="breadcrumb" aria-label="Breadcrumb">
                <ol class="breadcrumb-list">
                    <li><a href="../">Home</a></li>
                    <li><a href="../#${categorySlug}">${tool.categoryName}</a></li>
                    <li aria-current="page">${tool.name}</li>
                </ol>
            </nav>
            <span class="tool-category-badge">${tool.categoryName}</span>
            <h1 id="tool-page-title">${tool.name}</h1>
            <p class="tool-hero-desc">${tool.shortDesc}</p>
            <div class="tool-intro-meta">
                ${supportsLocalProcessingNote ? '<span class="tool-local-note">Runs locally in your browser</span>' : ''}
                ${tool.lastUpdated ? `<span>Updated ${tool.lastUpdated}</span>` : ''}
            </div>
        </div>
    </section>
    
    <div class="container page-wrapper tool-page-layout">
        <main class="main-content tool-main" id="main-content">
            ${adsTop}
            
            <section class="tool-workspace tool-workspace--${workspaceVariant}" aria-labelledby="tool-workspace-title">
                <div class="tool-workspace-heading">
                    <div class="tool-workspace-heading__title">
                        <p class="tool-section-kicker">Workspace</p>
                        <h2 id="tool-workspace-title">Use ${tool.name}</h2>
                    </div>
                </div>
                <div class="tool-interface-body">${toolHtmlContent}</div>
            </section>
            
            ${adsMid}
            
            <section class="tool-support" aria-label="Supporting information">
                <div class="tool-info-tabs" role="tablist" aria-label="Tool information">
                    <button class="tab-btn active" id="tab-button-desc" data-tab="desc" role="tab" aria-selected="true" aria-controls="tab-desc" tabindex="0">About</button>
                    ${hasHowTo ? '<button class="tab-btn" id="tab-button-how" data-tab="how" role="tab" aria-selected="false" aria-controls="tab-how" tabindex="-1">How to Use</button>' : ''}
                    ${hasFaqs ? '<button class="tab-btn" id="tab-button-faq" data-tab="faq" role="tab" aria-selected="false" aria-controls="tab-faq" tabindex="-1">FAQ</button>' : ''}
                </div>
                
                <div id="tab-desc" class="tab-content active" role="tabpanel" aria-labelledby="tab-button-desc">
                    <h2>About ${tool.name}</h2>
                    <p>${tool.metaDescription}</p>
                    ${(tool.features || []).length > 0 ? `<div class="tool-info-section"><h3>Features</h3><ul class="features-list">${tool.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul></div>` : ''}
                    ${benefitsHTML}
                </div>
                
                ${hasHowTo ? `<div id="tab-how" class="tab-content" role="tabpanel" aria-labelledby="tab-button-how" hidden>
                    <h2>How to use ${tool.name}</h2>
                    <ol class="how-to-list">
                        ${tool.howToUse.map(step => `<li>${escapeHtml(step)}</li>`).join('')}
                    </ol>
                </div>` : ''}
                
                ${hasFaqs ? `<div id="tab-faq" class="tab-content" role="tabpanel" aria-labelledby="tab-button-faq" hidden>
                    <h2>Frequently Asked Questions</h2>
                    <div class="faq-list">
                        ${validFaqs.map(faq => `
                        <div class="faq-item">
                            <h3 class="tool-faq-heading"><button type="button" class="faq-question" aria-expanded="false"><span>${escapeHtml(faq.q)}</span><span class="faq-icon" aria-hidden="true">▼</span></button></h3>
                            <div class="faq-answer"><p>${escapeHtml(faq.a)}</p></div>
                        </div>`).join('')}
                    </div>
                </div>` : ''}
            </section>

            ${relatedHTML}
            
            ${adsBottom}
        </main>
        
        <aside class="sidebar">
            ${sidebarWithAds.replace(/\{\{BASE_URL\}\}/g, '..')}
        </aside>
    </div>
    
    ${footerComponent.replace(/\{\{BASE_URL\}\}/g, '..').replace(/\{\{CURRENT_YEAR\}\}/g, String(new Date().getFullYear()))}
    
    <script>
        ${tool.toolScript}
    </script>
    <script src="../js/tools-index.js" defer></script>
    <script src="../js/main.js" defer></script>
    <script src="../js/forged-interactions.js" defer></script>
    <script src="../js/adaptive-entry.js" type="module"></script>
</body>
</html>`;
    
    return await minifyHTML(html);
};

const buildApp = async () => {
    // Generate Tools
    console.log('Generating tools pages...');
    for (const tool of tools) {
        const html = await buildToolPage(tool);
        await writeGeneratedFile(path.join(__dirname, 'tools', `${tool.slug}.html`), html);
        console.log(`- Created tools/${tool.slug}.html`);
    }

    // Generate standard pages
    console.log('Generating standard pages...');
    for (const page of pagesData) {
        const headExtra = `
        <link rel="manifest" href="../manifest.json">
        <meta name="theme-color" content="#ffffff">
        <meta property="og:title" content="${page.metaTitle}">
        <meta property="og:description" content="${page.metaDescription}">
        <meta property="og:url" content="${baseUrl}/pages/${page.slug}.html">
        <meta property="og:type" content="website">
        <link rel="canonical" href="${baseUrl}/pages/${page.slug}.html">
        `;
        let html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>${canonicalHostRedirectSnippet}${googleTagHeadSnippet}
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${page.metaTitle}</title>
    <meta name="description" content="${page.metaDescription}">
    <meta name="robots" content="index, follow">
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="../css/adaptive-ui.css">
    <link rel="stylesheet" href="../css/forged-system.css">
    ${headExtra}
</head>
<body data-forge-interface>
    ${headerComponent.replace(/\{\{BASE_URL\}\}/g, '..').replace(/\{\{SITE_NAME\}\}/g, 'ToolVerse')}
    
    <section class="page-hero" style="background: var(--bg-secondary); padding: 4rem 0; text-align: center; border-bottom: 1px solid var(--border);">
        <div class="container">
            <h1 style="font-size: 2.5rem;">${page.title}</h1>
        </div>
    </section>
    
    <div class="container page-wrapper">
        <main class="main-content" id="main-content" style="flex: 1 1 100%; max-width: 800px; margin: 0 auto; padding: 40px 20px;">
            <div class="page-content animate-on-scroll">
                ${page.contentHTML.replace('{{TOOL_LINKS}}', categories.filter(c => tools.some(t => getCanonicalCategorySlug(t) === c.slug)).map(c => `
                    <div class="sitemap-category">
                        <h3 style="margin-bottom:1rem; border-bottom: 2px solid ${c.color}; padding-bottom:0.5rem; display:inline-block;">${c.icon} ${c.name}</h3>
                        <ul style="list-style:none;">
                            ${tools.filter(t => getCanonicalCategorySlug(t) === c.slug).map(t => { const nt = normalizeToolPageDefinition(t); return `<li style="margin-bottom:0.5rem;"><a href="../tools/${nt.slug}.html">${escapeHtml(nt.name)}</a></li>`; }).join('')}
                        </ul>
                    </div>
                `).join(''))}
            </div>
        </main>
    </div>
    
    ${footerComponent.replace(/\{\{BASE_URL\}\}/g, '..').replace(/\{\{CURRENT_YEAR\}\}/g, String(new Date().getFullYear()))}
    <script src="../js/tools-index.js" defer></script>
    <script src="../js/main.js" defer></script>
    <script src="../js/adaptive-entry.js" type="module"></script>
</body>
</html>`;
        html = await minifyHTML(html);
        await writeGeneratedFile(path.join(__dirname, 'pages', `${page.slug}.html`), html);
        console.log(`- Created pages/${page.slug}.html`);
    }

    // Generate homepage
    console.log('Generating homepage...');
    
    const websiteSchema = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "url": `${baseUrl}/`,
        "name": "ToolVerse",
        "potentialAction": {
            "@type": "SearchAction",
            "target": `${baseUrl}/?q={search_term_string}`,
            "query-input": "required name=search_term_string"
        }
    };
    
    const headExtra = `
    <link rel="manifest" href="manifest.json">
    <meta name="theme-color" content="#F4F1EA">
    <meta property="og:title" content="${homepageData.metaTitle}">
    <meta property="og:description" content="${homepageData.metaDescription}">
    <meta property="og:url" content="${baseUrl}/">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="canonical" href="${baseUrl}/">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500..700;1,9..144,400..500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
    <script type="application/ld+json">${JSON.stringify(websiteSchema)}</script>
    `;

    const getToolCategory = (tool) => {
        const rawCategory = String(tool.category || '').trim();
        return categories.find(category =>
            category.slug.toLowerCase() === rawCategory.toLowerCase() ||
            category.name.toLowerCase() === rawCategory.toLowerCase()
        ) || {
            slug: rawCategory.toLowerCase().replace(/\s+tools?$/, '').replace(/[^a-z0-9]+/g, '-') || 'utility',
            name: tool.categoryName || rawCategory || 'Utility Tools',
            icon: '🔧',
            color: '#2F5D46'
        };
    };

    const catalogCategories = categories.filter(category =>
        tools.some(tool => getToolCategory(tool).slug === category.slug)
    );

    const CATEGORY_SVG_ICONS = {
        pdf: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6"/><path d="M9 11h2"/></svg>',
        image: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
        developer: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>',
        text: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>',
        student: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/></svg>',
        calculator: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2.5"/><line x1="8" y1="6" x2="16" y2="6"/><circle cx="8.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="15" r="1" fill="currentColor" stroke="none"/><path d="M15.5 14v4"/></svg>',
        utility: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
    };

    const featuredSet = new Set(homepageData.featuredSlugs || ['compress-image', 'merge-pdf', 'json-formatter', 'word-counter', 'emi-calculator', 'attendance-calculator']);
    const wideSet = new Set(['pdf-to-jpg', 'resize-image', 'crop-image', 'base64-encode', 'hash-generator', 'case-converter', 'percentage-calculator', 'gpa-calculator', 'qr-code-generator', 'split-pdf', 'webp-converter', 'password-generator']);

    const arcadeFiltersHTML = catalogCategories.map(category => {
        const count = tools.filter(tool => getToolCategory(tool).slug === category.slug).length;
        return `<button type="button" class="arcade-filter arcade-filter--${category.slug}" id="${category.slug}" data-filter="${category.slug}" aria-pressed="false" aria-controls="tools-arcade-grid">
            <span>${category.name}</span><span class="arcade-filter-count" aria-hidden="true">${count}</span>
        </button>`;
    }).join('');

    // Interleave featured, wide, and standard cards for an immediate editorial bento rhythm
    const featuredTools = tools.filter(tool => featuredSet.has(tool.slug));
    const wideTools = tools.filter(tool => !featuredSet.has(tool.slug) && wideSet.has(tool.slug));
    const standardTools = tools.filter(tool => !featuredSet.has(tool.slug) && !wideSet.has(tool.slug));
    const orderedTools = [];
    while (featuredTools.length || wideTools.length || standardTools.length) {
        if (featuredTools.length) orderedTools.push(featuredTools.shift());
        if (standardTools.length) orderedTools.push(standardTools.shift());
        if (standardTools.length) orderedTools.push(standardTools.shift());
        if (wideTools.length) orderedTools.push(wideTools.shift());
        if (wideTools.length) orderedTools.push(wideTools.shift());
        if (wideTools.length) orderedTools.push(wideTools.shift());
        if (standardTools.length && featuredTools.length) {
            orderedTools.push(standardTools.shift());
            orderedTools.push(featuredTools.shift());
            if (standardTools.length) orderedTools.push(standardTools.shift());
        }
        if (!featuredTools.length && !wideTools.length && standardTools.length) {
            orderedTools.push(...standardTools.splice(0));
        }
    }

    const arcadeCardsHTML = orderedTools.map((tool) => {
        const category = getToolCategory(tool);
        const categoryName = tool.categoryName || category.name;
        const toolName = tool.name || tool.title || tool.slug.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
        const toolDescription = tool.shortDesc || tool.description || 'Open this browser-powered tool.';
        const categorySvg = CATEGORY_SVG_ICONS[category.slug] || CATEGORY_SVG_ICONS.utility;
        const repairAttribute = tool.slug === 'compress-image' ? ' data-repair-utility="compress-image"' : '';
        const sizeVariant = featuredSet.has(tool.slug) ? 'featured' : (wideSet.has(tool.slug) ? 'wide' : 'standard');
        const featuredBadge = sizeVariant === 'featured' ? '<span class="monsoon-card-badge">Popular</span>' : '';
        return `<div class="arcade-tool-card-wrap arcade-tool-card-wrap--${sizeVariant}" data-category="${category.slug}" data-tool-id="${tool.slug}">
            <a href="tools/${tool.slug}.html" class="arcade-tool-card tool-card arcade-tool-card--${category.slug} arcade-tool-card--${sizeVariant}" data-category="${category.slug}" data-tool-id="${tool.slug}"${repairAttribute} aria-label="Open ${escapeHtml(toolName)}, ${escapeHtml(categoryName)}">
                <div class="arcade-card-meta">
                    <span class="arcade-card-icon arcade-card-icon--${category.slug}" aria-hidden="true">${categorySvg}</span>
                    ${featuredBadge}
                </div>
                <h3>${escapeHtml(toolName)}</h3>
                <p>${escapeHtml(toolDescription)}</p>
                <div class="arcade-card-footer">
                    <span class="arcade-card-category arcade-card-tag--${category.slug}">${escapeHtml(categoryName)}</span>
                    <span class="arcade-card-action" aria-hidden="true">Open tool <span>→</span></span>
                </div>
            </a>
        </div>`;
    }).join('');

    const quickJumpTools = [
        { slug: 'compress-image', label: 'Compress Image' },
        { slug: 'merge-pdf', label: 'Merge PDF' },
        { slug: 'json-formatter', label: 'JSON Formatter' },
        { slug: 'word-counter', label: 'Word Counter' },
        { slug: 'emi-calculator', label: 'EMI Calculator' }
    ];

    let homepageHTML = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>${canonicalHostRedirectSnippet}${googleTagHeadSnippet}
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${homepageData.metaTitle}</title>
    <meta name="description" content="${homepageData.metaDescription}">
    <meta name="keywords" content="${homepageData.keywords}">
    <meta name="robots" content="index, follow">
    <link rel="stylesheet" href="css/style.css">
    <link rel="stylesheet" href="css/adaptive-ui.css">
    <link rel="stylesheet" href="css/forged-system.css">
    ${headExtra}
</head>
<body class="homepage forge-home monsoon-studio" data-forge-interface>
    ${headerComponent.replace(/\{\{BASE_URL\}\}/g, '.').replace(/\{\{SITE_NAME\}\}/g, 'ToolVerse')}
    
    <main id="main-content">
    <section class="clean-hero tv-compact-hero monsoon-hero" id="hero-section" aria-labelledby="hero-title">
        <div class="container tv-hero-grid monsoon-hero__inner">
            <div class="hero-content monsoon-hero__header">
                <div class="tv-hero-eyebrow">
                    <span class="tv-hero-dot" aria-hidden="true"></span>
                    <span>${tools.length} browser tools · Zero file uploads · Works offline</span>
                </div>
                <h1 class="hero-title" id="hero-title">Quietly fast tools <em>for everyday files.</em></h1>
                <p class="hero-subtitle">PDFs, images, text, code, study, and finance utilities that run right on your device. No accounts, no server uploads, no waiting.</p>
            </div>

            <div class="tv-hero-search-col monsoon-hero__search" id="search-section" role="search" aria-labelledby="search-section-title">
                <h2 id="search-section-title" class="visually-hidden">Find a tool</h2>
                <div class="search-panel monsoon-search-pill">
                    <div class="search-container">
                        <span class="tv-search-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                        </span>
                        <label for="hero-search" class="visually-hidden">Search all ToolVerse tools</label>
                        <input type="text" id="hero-search" placeholder="Search ${tools.length} tools (PDF, image, JSON, EMI…)" autocomplete="off" role="combobox" aria-label="Search all ToolVerse tools" aria-autocomplete="list" aria-controls="hero-search-results" aria-expanded="false" aria-haspopup="listbox">
                        <button type="button" class="tv-search-kbd" data-command-trigger aria-label="Open Command Palette"><kbd>Ctrl</kbd><kbd>K</kbd></button>
                        <div id="hero-search-results" class="search-results" role="listbox" aria-label="Tool search results"></div>
                    </div>
                </div>
                <div class="monsoon-quick-row">
                    <span class="monsoon-quick-label">Quick open:</span>
                    <ul class="monsoon-quick-chips" aria-label="Popular tools">
                        ${quickJumpTools.map(item => `<li><a href="tools/${item.slug}.html" class="monsoon-quick-chip">${escapeHtml(item.label)}</a></li>`).join('')}
                    </ul>
                </div>
                <div class="monsoon-hero-footer">
                    <ul class="tv-hero-pills" aria-label="Platform highlights">
                        <li class="tv-stat-pill"><strong>${tools.length}</strong> Local Tools</li>
                        <li class="tv-stat-pill"><strong>0 B</strong> Uploaded</li>
                        <li class="tv-stat-pill"><strong>PWA</strong> Offline Ready</li>
                        <li class="tv-stat-pill"><strong>Chain</strong> Output → Input</li>
                    </ul>
                    <div class="hero-ctas">
                        <a href="#search-section" class="btn btn-primary btn-sm">Explore Tools</a>
                        <a href="#tools-arcade" class="btn btn-secondary btn-sm">Browse Catalog</a>
                    </div>
                </div>
                <div class="hero-wrench-container" id="hero-wrench-container" aria-hidden="true">
                    <svg viewBox="0 0 960 340" class="premium-wrench-svg" xmlns="http://www.w3.org/2000/svg">
                        <defs>
                            <linearGradient id="forged-steel" x1="0" y1="0" x2="0.92" y2="1">
                                <stop offset="0" stop-color="#c6d0c7" />
                                <stop offset="0.5" stop-color="#9fb0a2" />
                                <stop offset="1" stop-color="#5d7362" />
                            </linearGradient>
                            <linearGradient id="forged-edge" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stop-color="#e3e9e2" stop-opacity="0.52" />
                                <stop offset="1" stop-color="#3c4f41" stop-opacity="0.45" />
                            </linearGradient>
                            <linearGradient id="handle-bevel" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stop-color="#d2dbd3" stop-opacity="0.34" />
                                <stop offset="0.72" stop-color="#4c6152" stop-opacity="0.36" />
                            </linearGradient>
                        </defs>
                        <g>
                            <path fill-rule="evenodd" d="M20 45C79 13 151 30 193 87C208 108 222 126 248 136L696 136C713 84 762 48 820 48C888 48 943 103 943 170C943 237 888 292 820 292C762 292 713 256 696 204L248 204C222 214 208 232 193 253C151 310 79 327 20 295L83 219C106 236 136 226 148 199C156 181 156 159 148 141C136 114 106 104 83 121L20 45ZM820 94L850 102L876 120L894 145L901 170L894 195L876 220L850 238L820 246L790 238L764 220L746 195L739 170L746 145L764 120L790 102L820 94Z" fill="url(#forged-steel)" stroke="url(#forged-edge)" stroke-width="4" stroke-linejoin="round" />
                            <path d="M244 153C272 160 309 161 349 161H681C677 167 677 173 681 179H349C309 179 272 180 244 187C253 175 253 165 244 153Z" fill="url(#handle-bevel)" opacity="0.82" />
                        </g>
                    </svg>
                </div>
            </div>
        </div>
    </section>
    
    <section class="section tools-arcade monsoon-catalog" id="tools-arcade" aria-labelledby="tools-arcade-title">
        <div class="container">
            <div class="arcade-heading monsoon-catalog__head">
                <div>
                    <p class="monsoon-eyebrow">Studio Catalog</p>
                    <h2 id="tools-arcade-title">All ${tools.length} tools, ready offline</h2>
                </div>
                <p class="monsoon-catalog__note">Filter by category or press <kbd>Ctrl K</kbd> anywhere to jump straight to a utility.</p>
            </div>
            <section class="tv-showcase" data-tv-showcase-slides aria-roledescription="carousel" aria-label="ToolVerse workflow highlights">
                <div class="tv-showcase-bar">
                    <div class="tv-showcase-tabs" role="tablist" aria-label="Workflow highlights">
                        <button type="button" class="tv-showcase-pill is-active" role="tab" id="tv-slide-tab-0" aria-selected="true" aria-controls="tv-slide-panel-0" tabindex="0" data-tv-slide-pill="0"><span>01</span> Local-First</button>
                        <button type="button" class="tv-showcase-pill" role="tab" id="tv-slide-tab-1" aria-selected="false" aria-controls="tv-slide-panel-1" tabindex="-1" data-tv-slide-pill="1"><span>02</span> Tool Chaining</button>
                        <button type="button" class="tv-showcase-pill" role="tab" id="tv-slide-tab-2" aria-selected="false" aria-controls="tv-slide-panel-2" tabindex="-1" data-tv-slide-pill="2"><span>03</span> Vault &amp; Ctrl+K</button>
                    </div>
                    <div class="tv-showcase-controls">
                        <button type="button" class="tv-showcase-arrow" data-tv-slide-prev aria-label="Previous workflow slide">‹</button>
                        <button type="button" class="tv-showcase-arrow" data-tv-slide-next aria-label="Next workflow slide">›</button>
                    </div>
                </div>
                <div class="tv-showcase-viewport">
                    <div class="tv-showcase-track" data-tv-showcase-track>
                        <article class="tv-showcase-slide" role="tabpanel" id="tv-slide-panel-0" aria-labelledby="tv-slide-tab-0" data-tv-slide="0" aria-hidden="false">
                            <span class="tv-showcase-icon tv-showcase-icon--sage" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
                            </span>
                            <div class="tv-showcase-copy">
                                <strong>70 Local-First Tools</strong>
                                <p>Every PDF, image, developer, and finance tool runs inside your browser tab so your files never leave your device.</p>
                            </div>
                            <div class="tv-showcase-diagram" aria-hidden="true">
                                <span class="tv-node">Browser Tab</span>
                                <span class="tv-node-sep">→</span>
                                <span class="tv-node tv-node--accent">0 Bytes Uploaded</span>
                            </div>
                        </article>
                        <article class="tv-showcase-slide" role="tabpanel" id="tv-slide-panel-1" aria-labelledby="tv-slide-tab-1" data-tv-slide="1" aria-hidden="true">
                            <span class="tv-showcase-icon tv-showcase-icon--terracotta" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.6 8.6 15.4 15.4"/><path d="M18 6h-5a3 3 0 0 0-3 3v1"/></svg>
                            </span>
                            <div class="tv-showcase-copy">
                                <strong>Zero-Upload Tool Chaining</strong>
                                <p>Send text or processed images straight into the next utility in one click without saving temporary files to disk.</p>
                            </div>
                            <div class="tv-showcase-diagram" aria-hidden="true">
                                <span class="tv-node">JSON / Compress</span>
                                <span class="tv-node-sep">→</span>
                                <span class="tv-node tv-node--accent">Base64 / WebP</span>
                            </div>
                        </article>
                        <article class="tv-showcase-slide" role="tabpanel" id="tv-slide-panel-2" aria-labelledby="tv-slide-tab-2" data-tv-slide="2" aria-hidden="true">
                            <span class="tv-showcase-icon tv-showcase-icon--ochre" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 11v6"/><path d="M9 14h6"/></svg>
                            </span>
                            <div class="tv-showcase-copy">
                                <strong>My Files Vault &amp; Ctrl+K</strong>
                                <p>Keep recent inputs and finished outputs in local IndexedDB storage with instant keyboard search and offline PWA support.</p>
                            </div>
                            <div class="tv-showcase-diagram" aria-hidden="true">
                                <span class="tv-node">IndexedDB Vault</span>
                                <span class="tv-node-sep">·</span>
                                <span class="tv-node tv-node--accent"><kbd>Ctrl K</kbd> PWA</span>
                            </div>
                        </article>
                    </div>
                </div>
            </section>
            <div class="arcade-filter-shell" data-tv-sticky-toolbar>
                <div class="arcade-filters" role="group" aria-label="Filter tools by category">
                    <button type="button" class="arcade-filter active" id="all" data-filter="all" aria-pressed="true" aria-controls="tools-arcade-grid">
                        <span>All</span><span class="arcade-filter-count" aria-hidden="true">${tools.length}</span>
                    </button>
                    ${arcadeFiltersHTML}
                </div>
            </div>
            <div class="tv-arcade-meta-row">
                <p class="arcade-result-count" id="arcade-filter-status" aria-live="polite">Showing all ${tools.length} tools</p>
            </div>
            <div class="tools-arcade-grid" id="tools-arcade-grid">
                ${arcadeCardsHTML}
            </div>
        </div>
    </section>
    
    <section class="section monsoon-faq-section" aria-labelledby="faq-section-title">
        <div class="container monsoon-faq-layout">
            <div class="monsoon-faq-intro">
                <p class="monsoon-eyebrow">Questions &amp; Privacy</p>
                <h2 class="section-title" id="faq-section-title">How ToolVerse handles your files</h2>
                <p>Built as a static Progressive Web App so your documents, photos, and notes stay on your own machine.</p>
            </div>
            <div class="faq-list">
                ${homepageData.faqs.map(faq => `
                <div class="faq-item">
                    <h3 class="tool-faq-heading"><button type="button" class="faq-question" aria-expanded="false"><span>${escapeHtml(faq.q)}</span><span class="faq-icon" aria-hidden="true">▼</span></button></h3>
                    <div class="faq-answer"><p>${escapeHtml(faq.a)}</p></div>
                </div>`).join('')}
            </div>
        </div>
    </section>
    </main>
    
    ${homepageFooterComponent
        .replace(/\{\{BASE_URL\}\}/g, '.')
        .replace(/\{\{CURRENT_YEAR\}\}/g, String(new Date().getFullYear()))}
    
    <script>
        window.TOOLVERSE_TOOLS = ${JSON.stringify(tools.map(raw => { const t = normalizeToolPageDefinition(raw); return { name: t.name, slug: t.slug, category: t.categoryName, icon: t.icon, desc: t.shortDesc, keywords: asStringArray(t.keywords) }; }))};
    </script>
    <script src="js/main.js" defer></script>
    <script src="js/adaptive-entry.js" type="module"></script>
</body>
</html>`;
    
    homepageHTML = await minifyHTML(homepageHTML);
    await writeGeneratedFile(path.join(__dirname, 'index.html'), homepageHTML);
    console.log('- Created index.html');

    // Generate PWA assets
    console.log('Generating PWA assets...');
    const manifest = {
        name: "ToolVerse",
        short_name: "ToolVerse",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#F4F1EA",
        theme_color: "#FAF8F3",
        icons: [
            {
                src: "./icons/icon-192x192.png",
                sizes: "192x192",
                type: "image/png"
            },
            {
                src: "./icons/icon-512x512.png",
                sizes: "512x512",
                type: "image/png"
            }
        ]
    };
    await writeGeneratedFile(path.join(__dirname, 'manifest.json'), JSON.stringify(manifest, null, 2));

    const federationArtifacts = buildFederationArtifacts();
    await writeGeneratedFile(path.join(__dirname, 'project-manifest.json'), JSON.stringify(federationArtifacts.manifest, null, 2));
    await writeGeneratedFile(path.join(__dirname, 'toolverse-knowledge.json'), JSON.stringify(federationArtifacts.knowledge, null, 2));
    const toolsIndexPayload = tools.map(raw => {
        const t = normalizeToolPageDefinition(raw);
        return {
            name: t.name,
            slug: t.slug,
            category: t.categoryName,
            icon: t.icon,
            desc: t.shortDesc,
            keywords: asStringArray(t.keywords)
        };
    });
    await writeGeneratedFile(
        path.join(__dirname, 'js', 'tools-index.js'),
        `window.TOOLVERSE_TOOLS = window.TOOLVERSE_TOOLS || ${JSON.stringify(toolsIndexPayload)};\n`
    );
    
    const serviceWorker = `
    const CACHE_NAME = 'toolverse-cache-v12';
    const CORE_ASSETS = [
        './',
        './css/style.css',
        './css/forged-system.css',
        './css/tool-experience.css',
        './css/toolverse-experience.css',
        './css/adaptive-ui.css',
        './js/main.js',
        './js/tools-index.js',
        './js/tool-experience.js',
        './js/toolverse-experience.js',
        './js/adaptive-entry.js',
        './js/shared/adaptive/adaptive-host.js',
        './js/shared/adaptive/adaptive-session.js',
        './js/shared/adaptive/adaptive-recommendations.js',
        './js/shared/adaptive/idle-controller.js',
        './js/shared/adaptive/quality-manager.js',
        './js/shared/fabric/arcade-fabric.js',
        './js/nimo-core/federation/project-events.js',
        './js/nimo-core/utils/validation.js',
        './project-manifest.json',
        './toolverse-knowledge.json',
        './manifest.json',
        './offline.html'
    ];

    self.addEventListener('install', event => {
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)));
        self.skipWaiting();
    });

    self.addEventListener('activate', event => {
        event.waitUntil(caches.keys().then(keys => Promise.all(
            keys.filter(key => key.startsWith('toolverse-cache-') && key !== CACHE_NAME).map(key => caches.delete(key))
        )));
        self.clients.claim();
    });

    self.addEventListener('fetch', event => {
        if (event.request.method !== 'GET') return;
        const requestUrl = new URL(event.request.url);
        if (requestUrl.origin !== self.location.origin) return;

        if (event.request.mode === 'navigate') {
            event.respondWith((async () => {
                try {
                    const response = await fetch(event.request);
                    if (response.ok && !response.redirected) {
                        const cache = await caches.open(CACHE_NAME);
                        await cache.put(event.request, response.clone());
                    }
                    return response;
                } catch {
                    return (await caches.match(event.request, { ignoreSearch: true }))
                        || (await caches.match('./offline.html'));
                }
            })());
            return;
        }

        event.respondWith((async () => {
            const cached = await caches.match(event.request);
            if (cached) return cached;
            try {
                const response = await fetch(event.request);
                if (response.ok && !response.redirected) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(event.request, response.clone());
                }
                return response;
            } catch {
                return new Response('Offline and this resource is not cached.', {
                    status: 503,
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                });
            }
        })());
    });
    `;
    // Minify JS for Service Worker
    const swResult = await Terser.minify(serviceWorker);
    await writeGeneratedFile(path.join(__dirname, 'service-worker.js'), swResult.code || serviceWorker);

    // Create 404
    const html404 = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>${canonicalHostRedirectSnippet}${googleTagHeadSnippet}
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Page Not Found - ToolVerse</title>
    <meta name="robots" content="noindex, follow">
    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="/css/adaptive-ui.css">
    <link rel="stylesheet" href="/css/forged-system.css">
    <link rel="stylesheet" href="/css/toolverse-experience.css">
</head>
<body data-forge-interface style="display: flex; flex-direction: column; min-height: 100vh;">
    ${headerComponent.replace(/\{\{BASE_URL\}\}/g, '').replace(/\{\{SITE_NAME\}\}/g, 'ToolVerse')}
    
    <main id="main-content" style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2rem;">
        <h1 style="font-size: 6rem; margin: 0; color: var(--accent);">404</h1>
        <h2 style="margin-bottom: 2rem;">Oops! Page not found.</h2>
        <p id="not-found-status" style="margin-bottom: 2rem;">The tool or page you are looking for does not exist.</p>
        <a href="/" class="btn btn-primary">Go to Homepage</a>
    </main>
    
    ${footerComponent.replace(/\{\{BASE_URL\}\}/g, '').replace(/\{\{CURRENT_YEAR\}\}/g, String(new Date().getFullYear()))}
    
    <script src="/js/tools-index.js" defer></script>
    <script src="/js/main.js" defer></script>
    <script src="/js/adaptive-entry.js" type="module"></script>
</body>
</html>`;
    const min404 = await minifyHTML(html404);
    await writeGeneratedFile(path.join(__dirname, '404.html'), min404);
    console.log('- Created 404.html');

    const offlineHTML = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Offline - ToolVerse</title>
    <meta name="robots" content="noindex, follow">
    <link rel="stylesheet" href="/css/style.css">
</head>
<body style="display: flex; flex-direction: column; min-height: 100vh;">
    <main id="main-content" style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2rem;">
        <h1 style="font-size: 6rem; margin: 0; color: var(--accent);">Offline</h1>
        <h2 style="margin-bottom: 2rem;">No Internet Connection</h2>
        <p style="margin-bottom: 2rem;">Please check your connection and try again.</p>
        <button onclick="window.location.reload()" class="btn btn-primary">Retry</button>
    </main>
</body>
</html>`;
    const minOffline = await minifyHTML(offlineHTML);
    await writeGeneratedFile(path.join(__dirname, 'offline.html'), minOffline);
    console.log('- Created offline.html');

    // Generate sitemap.xml
    console.log('Generating sitemap.xml...');
    const date = new Date().toISOString().split('T')[0];
    let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
        <loc>${baseUrl}/</loc>
        <lastmod>${date}</lastmod>
        <priority>1.0</priority>
    </url>\n`;
    tools.forEach(t => {
        sitemap += `    <url>
        <loc>${baseUrl}/tools/${t.slug}.html</loc>
        <lastmod>${date}</lastmod>
        <priority>0.9</priority>
    </url>\n`;
    });
    pagesData.forEach(p => {
        sitemap += `    <url>
        <loc>${baseUrl}/pages/${p.slug}.html</loc>
        <lastmod>${date}</lastmod>
        <priority>0.5</priority>
    </url>\n`;
    });
    sitemap += `</urlset>`;
    await writeGeneratedFile(path.join(__dirname, 'sitemap.xml'), sitemap);
    console.log('- Created sitemap.xml');

    // Generate robots.txt
    console.log('Generating robots.txt...');
    const robots = `User-agent: *
Allow: /
Sitemap: ${baseUrl}/sitemap.xml
`;
    await writeGeneratedFile(path.join(__dirname, 'robots.txt'), robots);
    console.log('- Created robots.txt');

    console.log('Build complete!');
};

buildApp().catch(err => console.error(err));
