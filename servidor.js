// servidor.js
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import pool from './conexao.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: 'chave-secreta',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

// Pastas públicas e privadas
app.use('/publico', express.static(path.join(__dirname, 'publico')));

function verificarLogin(req, res, next) {
  if (req.session.usuario) {
    next();
  } else {
    res.redirect('/publico/login.html');
  }
}

app.use('/privado', verificarLogin, express.static(path.join(__dirname, 'privado')));

// Página inicial redireciona para login
app.get('/', (req, res) => {
  res.redirect('/publico/login.html');
});

// GET /login para evitar erro 405
app.get('/login', (req, res) => {
  res.redirect('/publico/login.html');
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/publico/login.html');
  });
});

// Login POST
app.post('/login', async (req, res) => {
  const { usuario, senha } = req.body;
  try {
    const result = await pool.query(
      'SELECT * FROM usuarios WHERE usuario=$1 AND senha=$2',
      [usuario, senha]
    );

    if (result.rows.length > 0) {
      req.session.usuario = result.rows[0];
      res.redirect('/privado/area.html'); // direcionamento automático
    } else {
      res.redirect('/publico/login.html?erro=1');
    }
  } catch (error) {
    console.error('Erro no banco de dados:', error);
    res.status(500).json({ error: 'Erro no banco de dados' });
  }
});

// API categorias
app.get('/api/categorias', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categorias ORDER BY nome_categoria');
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao listar categorias' });
  }
});

// API produtos (VIEW)
app.get('/api/produtos', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM vw_produtos_categorias ORDER BY id_produto');
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao listar produtos' });
  }
});

// CRUD produtos
app.post('/api/produtos', async (req, res) => {
  try {
    const { nome_produto, preco, estoque, fk_id_categoria } = req.body;

    // 1️⃣ Consulta o maior ID de produto já cadastrado
    const { rows } = await pool.query('SELECT MAX(id_produto) AS ultimo_id FROM produtos');
    const proximoId = (rows[0].ultimo_id || 0) + 1; // se não houver produtos, começa do 1

    // 2️⃣ Insere o novo produto usando o ID sequencial
    await pool.query(
      'INSERT INTO produtos (id_produto, nome_produto, preco, estoque, fk_id_categoria) VALUES ($1, $2, $3, $4, $5)',
      [proximoId, nome_produto, preco, estoque, fk_id_categoria]
    );

    res.json({ mensagem: `Produto cadastrado com sucesso! Novo ID: ${proximoId}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao cadastrar produto' });
  }
});


app.put('/api/produtos/:id', async (req, res) => {
  try {
    const { nome_produto, preco, estoque, fk_id_categoria } = req.body;
    const { id } = req.params;
    await pool.query(
      'UPDATE produtos SET nome_produto=$1, preco=$2, estoque=$3, fk_id_categoria=$4 WHERE id_produto=$5',
      [nome_produto, preco, estoque, fk_id_categoria, id]
    );
    res.json({ mensagem: 'Produto atualizado com sucesso!' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao atualizar produto' });
  }
});

app.delete('/api/produtos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM produtos WHERE id_produto=$1', [id]);
    res.json({ mensagem: 'Produto excluído com sucesso!' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao excluir produto' });
  }
});

// Servidor
app.listen(3000, () => {
  console.log('🚀 Servidor rodando em http://localhost:3000');
});
