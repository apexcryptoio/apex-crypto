(() => {
  const A = window.APEX;
  if (!A) return;

  // Load enhancements from this already-referenced entry point so the static app
  // does not need a second bootstrap or an additional third-party dependency.
  const src = './supabase-workflows.js?v=20261203-2';
  if (!document.querySelector(`script[data-apex-workflows="${src}"]`)) {
    const script = document.createElement('script');
    script.src = src;
    script.dataset.apexWorkflows = src;
    script.async = false;
    document.head.appendChild(script);
  }
})();
