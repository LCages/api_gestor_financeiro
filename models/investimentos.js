const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Usuarios = require('./usuarios');
const Cartoes = require('./cartoes');

const Investimentos = sequelize.define('Investimentos', {

  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },

  descricao: {
    type: DataTypes.STRING,
    allowNull: false
  },

  valor_inicial: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },

  percentual_cdi: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false
  },

  data_inicio: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },

  ativo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },

  usuarioId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },

  // 🔥 vínculo com cartão
  cartoesId: {
    type: DataTypes.INTEGER,
    allowNull: false
  }

});


// 🔥 RELAÇÃO USUÁRIO
Usuarios.hasMany(Investimentos, {foreignKey: 'usuarioId'});
Investimentos.belongsTo(Usuarios, {foreignKey: 'usuarioId'});

// 🔥 RELAÇÃO CARTÃO
Cartoes.hasMany(Investimentos, {foreignKey: 'cartoesId'});
Investimentos.belongsTo(Cartoes, {foreignKey: 'cartoesId'});

module.exports = Investimentos;