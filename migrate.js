const sequelize = require('./config/database');

require('./models/cartoes');
require('./models/lancamentos');
require('./models/orcamentos');

//sequelize.sync({ force: true });

sequelize.sync({ alter: true })
  .then(() => console.log('Banco sincronizado'))
  .catch(err => console.error('Erro:', err));