/* =========================================================
   Tecnologia para Todos — Configuração pública do Supabase
   ---------------------------------------------------------
   • Contém apenas a URL do projeto e a chave pública
     (publishable / anon key), seguras para uso no navegador.
   • A proteção dos dados é garantida por Row Level Security
     no Postgres (ver supabase/migrations/001_progress.sql).
   • Nunca coloque service_role ou chaves secretas neste arquivo.
   ========================================================= */
(function (root) {
  'use strict';

  const config = Object.freeze({
    url: 'https://pucorzqakjuupnesihxb.supabase.co',
    publishableKey: 'sb_publishable_2YGey0rHG_hEUuCOk_IQvA_4o6al-Lg',
  });

  root.TPT_SUPABASE_CONFIG = config;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = config;
  }
})(typeof window !== 'undefined' ? window : globalThis);
