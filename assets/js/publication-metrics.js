// Use native text so Stars inherits the button theme without an embedded badge box.
(() => {
  const links = document.querySelectorAll('[data-github-repo]');
  const repos = new Set(Array.from(links, link => link.dataset.githubRepo));
  const display = (repo, count) => {
    links.forEach(link => {
      if (link.dataset.githubRepo === repo) {
        link.querySelector('[data-star-count]').textContent = count.toLocaleString('en-US');
      }
    });
  };
  repos.forEach(async repo => {
    const key = `github-stars:${repo}`;
    let cached;
    try {
      cached = JSON.parse(localStorage.getItem(key));
      if (Number.isInteger(cached?.count) && cached.count >= 0) display(repo, cached.count);
      if (cached?.savedAt && Date.now() - cached.savedAt < 15 * 60 * 1000) return;
    } catch (_) { /* Storage can be disabled. */ }
    try {
      const response = await fetch(`https://api.github.com/repos/${repo}`, {
        signal: AbortSignal.timeout(8000),
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const data = await response.json();
      if (!Number.isInteger(data.stargazers_count) || data.stargazers_count < 0) return;
      display(repo, data.stargazers_count);
      try {
        localStorage.setItem(key, JSON.stringify({ count: data.stargazers_count, savedAt: Date.now() }));
      } catch (_) { /* Updating the displayed count does not require storage. */ }
    } catch (_) { /* Keep the cached count, or an honest unavailable dash. */ }
  });
})();
