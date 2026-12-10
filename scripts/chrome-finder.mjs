/**
 * 自动定位本机已安装的 Chrome / Edge 可执行文件，无需下载 Playwright 浏览器
 */

import fs from 'node:fs';
import path from 'node:path';

export function findLocalBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const local = process.env.LOCALAPPDATA || '';

  const candidates = [
    path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ];

  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }

  throw new Error('未在本机找到 Chrome 或 Edge，请通过环境变量 CHROME_PATH 指定浏览器可执行路径。');
}
