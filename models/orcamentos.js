const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Usuarios = require('./usuarios');

const Orcamentos = sequelize.define('Orcamentos', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  categoria: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  limite: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  moeda: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'BRL',
  },
  usuarioId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
});

Usuarios.hasMany(Orcamentos, { foreignKey: 'usuarioId' });
Orcamentos.belongsTo(Usuarios, { foreignKey: 'usuarioId' });

module.exports = Orcamentos;
