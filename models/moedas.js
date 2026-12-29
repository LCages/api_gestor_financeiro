const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Usuarios = require('./usuarios');

const Moedas = sequelize.define('Moedas', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  codigo: {
    type: DataTypes.STRING(10),
    allowNull: false
  },
  usuarioId: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
}, {
  tableName: 'moedas'
});

Usuarios.hasMany(Moedas, { foreignKey: 'usuarioId' });
Moedas.belongsTo(Usuarios, { foreignKey: 'usuarioId' });

module.exports = Moedas;
