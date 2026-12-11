const cron = require('node-cron');
const { sincronizarCdiEProcessarRendimentos } = require('./services/investimentoService');

// Configura para executar às 20h00, de segunda a sexta-feira (Dias úteis)
cron.schedule('0 20 * * 1-5', async () => {
  console.log('⏰ Iniciando execução automática do cálculo de rendimento do CDI...');
  await sincronizarCdiEProcessarRendimentos();
});