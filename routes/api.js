const express = require('express');
const router = express.Router();
const Lancamentos = require('../models/lancamentos');
const Cartoes = require('../models/cartoes');
const Usuarios = require('../models/usuarios');
const Orcamentos = require('../models/orcamentos');
const Moedas = require('../models/moedas');
const { Op } = require('sequelize');

const MOEDAS_PERMITIDAS = [
  'USD', 'EUR', 'JPY', 'GBP', 'CNY', 'CHF', 'AUD', 'CAD', 'HKD', 'SGD', 'BRL'
];

Orcamentos.sync().catch((err) => {
  console.error('Erro ao sincronizar tabela Orcamentos:', err.message);
});
Moedas.sync().catch((err) => {
  console.error('Erro ao sincronizar tabela Moedas:', err.message);
});

async function garantirMoedaUsuario(usuarioId, codigo) {
  const cod = String(codigo || 'BRL').toUpperCase();
  if (!MOEDAS_PERMITIDAS.includes(cod)) return;
  const existe = await Moedas.findOne({ where: { usuarioId, codigo: cod } });
  if (existe) return;
  const total = await Moedas.count({ where: { usuarioId } });
  if (total < 5) {
    await Moedas.create({ usuarioId, codigo: cod });
  }
}
const auth = require("../middleware/auth");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET;

router.post("/register", async (req, res) => {
  const { nome, email, senha } = req.body;
  const emailLimpo = typeof email === "string" ? email.trim().toLowerCase() : "";
  const nomeLimpo = typeof nome === "string" ? nome.trim() : "";

  if (!nomeLimpo || !emailLimpo || !senha) {
    return res.status(400).json({ error: "Preencha todos os campos" });
  }

  try {
    const existe = await Usuarios.findOne({
      where: { email: { [Op.iLike]: emailLimpo } }
    });

    if (existe) {
      return res.status(400).json({ error: "Email já cadastrado" });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const usuario = await Usuarios.create({
      nome: nomeLimpo,
      email: emailLimpo,
      senha: senhaHash
    });

    res.json({
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone || ""
      }
    });

  } catch (err) {
    res.status(500).json({ error: "Erro no cadastro" });
  }
});

router.post("/login", async (req, res) => {
  const { email, senha } = req.body;
  const emailLimpo = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!emailLimpo || !senha) {
    return res.status(400).json({ error: "Preencha email e senha" });
  }

  try {
    const usuario = await Usuarios.findOne({
      where: { email: { [Op.iLike]: emailLimpo } }
    });

    if (!usuario) {
      return res.status(400).json({ error: "Usuário não encontrado" });
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);

    if (!senhaValida) {
      return res.status(400).json({ error: "Senha inválida" });
    }

    const token = jwt.sign(
      { id: usuario.id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone || ""
      },
      token
    });

  } catch (err) {
    res.status(500).json({ error: "Erro no login" });
  }
});

// 📌 LOGOUT
router.post("/logout", (req, res) => {
  // JWT é stateless — o token é removido no cliente.
  // Esta rota existe para log/auditoria ou futura blacklist.
  res.json({ message: "Logout realizado com sucesso" });
});

router.use(auth);

// 📌 CRIAR CARTÃO
router.post('/cartoes', async (req, res) => {
  try {
    const { nome, cor, moeda } = req.body;

    if (!nome) {
      return res.status(400).json({ error: "Nome é obrigatório" });
    }

    const totalCartoes = await Cartoes.count({
      where: { usuarioId: req.usuarioId }
    });

    if (totalCartoes >= 5) {
      return res.status(400).json({ error: "Limite máximo de 5 cartões atingido" });
    }

    const cartoes = await Cartoes.create({
      nome,
      cor,
      moeda: moeda || 'BRL',
      usuarioId: req.usuarioId
    });

    await garantirMoedaUsuario(req.usuarioId, cartoes.moeda);

    res.status(201).json(cartoes);

  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// 📌 LISTAR CARTÕES
router.get('/cartoes', async (req, res) => {
  try {
    const cartoes = await Cartoes.findAll({
      where: { usuarioId: req.usuarioId },
      order: [['id', 'ASC']]
    });

    res.json(cartoes);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📌 ATUALIZAR CARTÃO
router.put('/cartoes/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const { nome, cor, moeda } = req.body;

    if (!nome || !String(nome).trim()) {
      return res.status(400).json({ error: "Nome é obrigatório" });
    }

    const cartao = await Cartoes.findOne({
      where: {
        id,
        usuarioId: req.usuarioId
      }
    });

    if (!cartao) {
      return res.status(404).json({ error: "Cartão não encontrado" });
    }

    await cartao.update({
      nome: String(nome).trim(),
      cor: cor || cartao.cor,
      moeda: moeda || cartao.moeda
    });

    await garantirMoedaUsuario(req.usuarioId, cartao.moeda);

    res.json(cartao);

  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 📌 DELETAR CARTÃO
router.delete('/cartoes/:id', async (req, res) => {
  try {
    const id = req.params.id;

    // 🔥 impede deletar se tiver lançamentos vinculados
    const vinculos = await Lancamentos.count({
      where: { 
        cartoesId: id,
        usuarioId: req.usuarioId
      }
    });

    if (vinculos > 0) {
      return res.status(400).json({
        error: "Não é possível excluir: existem lançamentos nesse cartão"
      });
    }

    const deletado = await Cartoes.destroy({
      where: { 
        id, 
        usuarioId: req.usuarioId 
      }
    });

    if (!deletado) {
      return res.status(404).json({ error: "Cartão não encontrado" });
    }

    res.json({ message: "Cartão deletado com sucesso" });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 📌 LISTAR lancamentos (COM FILTRO DE CARTÃO 🔥)
router.get('/lancamentos', async (req, res) => {
  try {
    const { cartoes } = req.query;

    let where = {
      usuarioId: req.usuarioId
    };

    if (cartoes) {
      where.cartoesId = cartoes;
    }

    // 🔥 intervalo do mês atual
    const hoje = new Date();

    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59);

    // 🔥 BUSCA TODOS (para tabela e saldo total)
    const dados = await Lancamentos.findAll({
      where,
      include: Cartoes,
      order: [['data', 'DESC']]
    });

    // 🔥 BUSCA SOMENTE DO MÊS (para receitas/despesas)
    const dadosMes = await Lancamentos.findAll({
      where: {
        ...where,
        data: {
          [Op.between]: [inicioMes, fimMes]
        }
      }
    });

    let receitas = 0;
    let despesas = 0;

    dadosMes.forEach(item => {
      const valor = Number(item.valor) || 0;

      if (item.status === 'receita') receitas += valor;
      else despesas += valor;
    });

    // 🔥 TOTAL GERAL (continua tudo)
    let totalReceitas = 0;
    let totalDespesas = 0;

    dados.forEach(item => {
      const valor = Number(item.valor) || 0;

      if (item.status === 'receita') totalReceitas += valor;
      else totalDespesas += valor;
    });

    res.json({
      total: dados.length,

      // 🔥 AGORA CORRETO
      receitas,          // só mês atual
      despesas,          // só mês atual

      valor_total: totalReceitas - totalDespesas, // 🔥 total geral

      dados
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 📌 CRIAR LANÇAMENTO
router.post('/lancamentos', async (req, res) => {
  try {
    const {
      data,
      categoria,
      descricao,
      valor,
      status,
      cartoesId
    } = req.body;

    // 🔥 validação melhor
    if (!descricao || !valor || !status || !cartoesId) {
      return res.status(400).json({ error: "Campos obrigatórios faltando" });
    }

    // 🔥 garante data sempre preenchida
    const novaData = data ? data : new Date();

    const novo = await Lancamentos.create({
      data: novaData,
      categoria,
      descricao,
      valor,
      status,
      cartoesId,
      usuarioId: req.usuarioId
    });

    res.status(201).json(novo);

  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 📌 ATUALIZAR LANÇAMENTO
router.put('/lancamentos/:id', async (req, res) => {
  try {
    const id = req.params.id;

    const {
      data,
      categoria,
      descricao,
      valor,
      status,
      cartoesId,
    } = req.body;

    const atualizado = await Lancamentos.update(
      {
        data,
        categoria,
        descricao,
        valor,
        status,
        cartoesId
      },
      { where: { 
        id, 
        usuarioId: req.usuarioId 
      } 
    });

    if (atualizado[0] === 0) {
      return res.status(404).json({ error: "Não encontrado" });
    }

    res.json({ message: "Atualizado com sucesso" });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📌 DELETAR
router.delete('/lancamentos/:id', async (req, res) => {
  try {
    const deletado = await Lancamentos.destroy({
      where: { 
        id: req.params.id,
        usuarioId: req.usuarioId
      }
    });

    if (!deletado) {
      return res.status(404).json({ message: 'Não encontrado' });
    }

    res.json({ message: 'Deletado com sucesso' });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 📌 BUSCAR (COM CARTÃO 🔥)
router.get('/buscar', async (req, res) => {
  try {
    const busca = req.query.descricao || '';
    const cartoes = req.query.cartoes;

    let where = {
      usuarioId: req.usuarioId,
      descricao: {
        [Op.like]: `%${busca}%`
      }
    };

    if (cartoes) {
      where.cartoesId = cartoes;
    }

    const dados = await Lancamentos.findAll({
      where,
      include: Cartoes
    });

    let receitas = 0;
    let despesas = 0;

    dados.forEach(item => {
      const valor = Number(item.valor) || 0;

      if (item.status === 'receita') receitas += valor;
      else despesas += valor;
    });

    res.json({
      total: dados.length,
      receitas,
      despesas,
      valor_total: receitas - despesas,
      dados
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📌 ROTA DE CÂMBIO DINÂMICA
router.get('/cambio', async (req, res) => {
  try {
    let { from, to } = req.query;

    // 🔥 padrão se não vier nada
    if (!from || !to) {
      from = 'EUR';
      to = 'BRL';
    }

    const hoje = new Date();
    const passado = new Date();
    passado.setDate(hoje.getDate() - 30);

    const formatar = (d) =>
      new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .split("T")[0];

    const url = `https://api.frankfurter.dev/v1/${formatar(passado)}..${formatar(hoje)}?from=${from}&to=${to}`;

    const response = await fetch(url);
    const data = await response.json();

    res.json(data);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao buscar câmbio" });
  }
});

// 📌 ORÇAMENTOS / TETOS POR CATEGORIA
router.get('/orcamentos', async (req, res) => {
  try {
    const lista = await Orcamentos.findAll({
      where: { usuarioId: req.usuarioId },
      order: [['categoria', 'ASC']]
    });
    res.json(lista);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/orcamentos', async (req, res) => {
  try {
    const { categoria, limite, moeda } = req.body;
    const limiteNum = Number(limite);

    if (!categoria) {
      return res.status(400).json({ error: "Categoria é obrigatória" });
    }

    if (!Number.isFinite(limiteNum) || limiteNum <= 0) {
      return res.status(400).json({ error: "Limite deve ser maior que zero" });
    }

    const existente = await Orcamentos.findOne({
      where: {
        usuarioId: req.usuarioId,
        categoria
      }
    });

    if (existente) {
      await existente.update({
        limite: limiteNum,
        moeda: moeda || existente.moeda || 'BRL'
      });
      return res.json(existente);
    }

    const novo = await Orcamentos.create({
      categoria,
      limite: limiteNum,
      moeda: moeda || 'BRL',
      usuarioId: req.usuarioId
    });

    res.status(201).json(novo);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/orcamentos/:categoria', async (req, res) => {
  try {
    const categoria = decodeURIComponent(req.params.categoria);
    await Orcamentos.destroy({
      where: {
        usuarioId: req.usuarioId,
        categoria
      }
    });
    res.json({ message: "Orçamento removido com sucesso" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📌 PERFIL DO USUÁRIO (GET / PUT EMAIL & TELEFONE / PUT SENHA)
router.get('/perfil', async (req, res) => {
  try {
    const usuario = await Usuarios.findByPk(req.usuarioId, {
      attributes: ['id', 'nome', 'email', 'telefone']
    });
    if (!usuario) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }
    res.json({
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone || ""
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/perfil', async (req, res) => {
  try {
    const { nome, email, telefone } = req.body;
    const usuario = await Usuarios.findByPk(req.usuarioId);

    if (!usuario) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    const emailLimpo = typeof email === "string" ? email.trim().toLowerCase() : usuario.email;
    if (!emailLimpo || !emailLimpo.includes("@")) {
      return res.status(400).json({ error: "Informe um e-mail válido" });
    }

    if (emailLimpo !== (usuario.email || "").toLowerCase()) {
      const emUso = await Usuarios.findOne({
        where: {
          email: { [Op.iLike]: emailLimpo },
          id: { [Op.ne]: req.usuarioId }
        }
      });
      if (emUso) {
        return res.status(400).json({ error: "Este e-mail já está em uso" });
      }
    }

    const nomeLimpo =
      typeof nome === "string" && nome.trim() ? nome.trim() : usuario.nome;
    const telefoneLimpo =
      telefone === undefined
        ? usuario.telefone
        : String(telefone || "").trim() || null;

    await usuario.update({
      nome: nomeLimpo,
      email: emailLimpo,
      telefone: telefoneLimpo
    });

    res.json({
      message: "Perfil atualizado com sucesso",
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone || ""
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/perfil/senha', async (req, res) => {
  try {
    const { senhaAtual, novaSenha } = req.body;

    if (!senhaAtual || !novaSenha) {
      return res.status(400).json({ error: "Preencha a senha atual e a nova senha" });
    }

    if (String(novaSenha).length < 6) {
      return res.status(400).json({ error: "A nova senha deve ter no mínimo 6 caracteres" });
    }

    const usuario = await Usuarios.findByPk(req.usuarioId);
    if (!usuario) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    const senhaValida = await bcrypt.compare(senhaAtual, usuario.senha);
    if (!senhaValida) {
      return res.status(400).json({ error: "Senha atual incorreta" });
    }

    const novaHash = await bcrypt.hash(novaSenha, 10);
    await usuario.update({ senha: novaHash });

    res.json({ message: "Senha alterada com sucesso" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📌 MOEDAS DO USUÁRIO (MÁXIMO 5)
router.get('/moedas', async (req, res) => {
  try {
    let lista = await Moedas.findAll({
      where: { usuarioId: req.usuarioId },
      order: [['id', 'ASC']]
    });

    if (lista.length === 0) {
      const iniciais = ['BRL', 'USD', 'EUR'];
      for (const codigo of iniciais) {
        await Moedas.create({ usuarioId: req.usuarioId, codigo });
      }
      lista = await Moedas.findAll({
        where: { usuarioId: req.usuarioId },
        order: [['id', 'ASC']]
      });
    }

    res.json(lista);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/moedas', async (req, res) => {
  try {
    const codigo = String(req.body?.codigo || '').toUpperCase().trim();

    if (!MOEDAS_PERMITIDAS.includes(codigo)) {
      return res.status(400).json({ error: "Moeda não suportada" });
    }

    const existe = await Moedas.findOne({
      where: { usuarioId: req.usuarioId, codigo }
    });
    if (existe) {
      return res.json(existe);
    }

    const total = await Moedas.count({ where: { usuarioId: req.usuarioId } });
    if (total >= 5) {
      return res.status(400).json({ error: "Limite máximo de 5 moedas atingido" });
    }

    const nova = await Moedas.create({
      usuarioId: req.usuarioId,
      codigo
    });

    res.status(201).json(nova);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/moedas/:codigo', async (req, res) => {
  try {
    const codigo = String(req.params.codigo || '').toUpperCase().trim();

    const total = await Moedas.count({ where: { usuarioId: req.usuarioId } });
    if (total <= 1) {
      return res.status(400).json({ error: "Você precisa manter pelo menos 1 moeda ativa" });
    }

    const emUso = await Cartoes.count({
      where: { usuarioId: req.usuarioId, moeda: codigo }
    });
    if (emUso > 0) {
      return res.status(400).json({
        error: `Não é possível remover ${codigo}: existe cartão vinculado a esta moeda`
      });
    }

    await Moedas.destroy({
      where: { usuarioId: req.usuarioId, codigo }
    });

    res.json({ message: "Moeda removida com sucesso" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;