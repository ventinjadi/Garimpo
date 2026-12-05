'use strict';

const collect = document.getElementById('collect');
const statusText = document.getElementById('status');
const download = document.getElementById('download');

collect.onclick = async () => {
  collect.disabled = true;
  download.hidden = true;
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute('href');
  statusText.textContent = 'Lendo os posts visíveis…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const page = new URL(tab.url);
    if (!['https://www.instagram.com', 'https://instagram.com'].includes(page.origin) ||
        !/^\/[\w.]+\/saved(?:\/|$)/.test(page.pathname)) {
      throw new Error('Abra a página de Salvos do seu perfil no Instagram.');
    }
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, files: ['collect.js']
    });
    if (!Array.isArray(result) || !result.length) {
      statusText.textContent = 'Nenhum post à vista. Abra uma coleção ou role até a grade e tente novamente.';
      return;
    }
    const contents = JSON.stringify({ format: 'garimpo.instagram.visible.v1', posts: result }, null, 2);
    download.href = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
    download.hidden = false;
    statusText.textContent = result.length + ' post(s). Baixe o arquivo e selecione-o em Importar no Garimpo.';
  } catch (error) {
    statusText.textContent = error.message.startsWith('Abra a página') ? error.message :
      'Abra os Salvos do Instagram, volte à extensão e tente novamente.';
  } finally {
    collect.disabled = false;
  }
};
