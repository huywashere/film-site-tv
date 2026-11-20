import { chromium } from '@playwright/test';
import path from 'path';
import fs from 'fs';

const artifactDir = 'C:/Users/Win11/.gemini/antigravity/brain/b7813b1b-f87e-4a7c-8641-6f36f4b931e4';

async function run() {
  console.log('Launching browser...');
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();

  console.log('Navigating to https://beta.cno.to/ ...');
  try {
    const res = await page.goto('https://beta.cno.to/', { waitUntil: 'networkidle', timeout: 45000 });
    console.log('Status:', res?.status());
  } catch (err) {
    console.warn('Navigation note:', err.message);
  }

  await page.waitForTimeout(4000);

  // Take full viewport screenshot
  await page.screenshot({ path: path.join(artifactDir, 'cno-beta-home-1080p.png') });
  console.log('Saved cno-beta-home-1080p.png');

  // Scroll down a bit and take another screenshot
  await page.evaluate(() => window.scrollBy(0, 600));
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(artifactDir, 'cno-beta-home-scrolled.png') });
  console.log('Saved cno-beta-home-scrolled.png');

  // Extract deep UI/UX details
  const details = await page.evaluate(() => {
    // 1. Theme and Root Variables
    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    
    // 2. Navigation bar structure
    const navEl = document.querySelector('nav') || document.querySelector('header');
    const navHTML = navEl ? navEl.outerHTML : null;

    // 3. Find Cards
    const allLinks = Array.from(document.querySelectorAll('a[href*="/movie/"], a[href*="/show/"], a[href*="/anime/"]'));
    const sampleCards = allLinks.slice(0, 5).map(a => {
      const parent = a.closest('article') || a.closest('li') || a.parentElement;
      return {
        href: a.getAttribute('href'),
        cardHTML: (parent || a).outerHTML,
        cardComputedStyle: parent ? {
          background: getComputedStyle(parent).background,
          borderRadius: getComputedStyle(parent).borderRadius,
          boxShadow: getComputedStyle(parent).boxShadow,
          backdropFilter: getComputedStyle(parent).backdropFilter,
          border: getComputedStyle(parent).border,
          transform: getComputedStyle(parent).transform,
          transition: getComputedStyle(parent).transition,
        } : null,
      };
    });

    // 4. Hero or featured item
    const heroEl = document.querySelector('[class*="hero"], [class*="Hero"], [class*="banner"], [class*="Banner"], main > div:first-child');
    const heroHTML = heroEl ? heroEl.outerHTML.slice(0, 3000) : null;

    // 5. CSS files & Styles
    const stylesheets = Array.from(document.styleSheets).map(s => {
      try {
        return Array.from(s.cssRules).map(r => r.cssText).join('\n');
      } catch (e) {
        return `Cross-origin: ${s.href}`;
      }
    });

    // 6. Badges and Pills
    const badges = Array.from(document.querySelectorAll('[class*="badge"], [class*="pill"], [class*="tag"], [class*="chip"], [class*="score"], [class*="rating"]')).slice(0, 10).map(b => ({
      className: b.className,
      text: b.innerText,
      html: b.outerHTML,
      style: {
        background: getComputedStyle(b).background,
        color: getComputedStyle(b).color,
        borderRadius: getComputedStyle(b).borderRadius,
        border: getComputedStyle(b).border,
        fontSize: getComputedStyle(b).fontSize,
        padding: getComputedStyle(b).padding,
      }
    }));

    // 7. General body typography and colors
    return {
      title: document.title,
      htmlBackground: rootStyle.backgroundColor,
      bodyBackground: bodyStyle.backgroundColor,
      fontFamily: bodyStyle.fontFamily,
      navHTML: navHTML ? navHTML.slice(0, 2000) : null,
      sampleCards,
      heroHTML,
      badges,
      cssLength: stylesheets.join('\n').length,
      cssSample: stylesheets.join('\n').slice(0, 5000),
    };
  });

  fs.writeFileSync(path.join(artifactDir, 'cno-beta-analysis.json'), JSON.stringify(details, null, 2));
  console.log('Analysis saved to cno-beta-analysis.json');
  console.log('Title:', details.title);
  console.log('Body background:', details.bodyBackground);
  console.log('Font family:', details.fontFamily);
  console.log('Sample cards count:', details.sampleCards.length);

  await browser.close();
}

run().catch(console.error);
