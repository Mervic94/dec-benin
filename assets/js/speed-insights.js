/**
 * Vercel Speed Insights
 * Vanilla JavaScript initialization for static HTML sites
 * @version 1.0.0
 */

(function() {
  'use strict';
  
  // Initialize Speed Insights
  window.si = window.si || function() {
    (window.siq = window.siq || []).push(arguments);
  };
  
  // Load the Speed Insights script
  var script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/speed-insights/script.js';
  
  // Add error handling
  script.onerror = function() {
    console.warn('Vercel Speed Insights: Script failed to load');
  };
  
  // Append script to document
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      document.head.appendChild(script);
    });
  } else {
    document.head.appendChild(script);
  }
})();
