<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{ $title }}</title>
<meta name="description" content="Создайте чековую книжку желаний для близкого человека и скачайте карточки для печати.">
<link rel="icon" href="/favicon.svg">
@vite('resources/ui/main.tsx')
</head><body class="antialiased"><div id="app" class="site-content" data-page="{{ $page }}" data-price-minor="{{ config('expresspay.price_minor') }}"></div>
<script>
  if (!location.pathname.startsWith("/projects/") && !location.search.includes("render_invoice=")) {
  (function(m,e,t,r,i,k,a){
    m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j=0; j<document.scripts.length; j++) {
      if (document.scripts[j].src === r) return;
    }
    k=e.createElement(t); a=e.getElementsByTagName(t)[0];
    k.async=1; k.src=r; a.parentNode.insertBefore(k,a);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=114113381', 'ym');
  ym(114113381, 'init', {
    ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer",
    referrer:document.referrer, url:location.origin + "/", accurateTrackBounce:true, trackLinks:true
  });
  }
</script>
</body></html>
