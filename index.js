const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());
app.use(cors());

// --- CREDENCIALES DE ADMINISTRADOR Y SECRETO DEL TOKEN ---
const ADMIN_USER = {
    username: 'admin',
    password: 'password123'
};
// En una aplicación real, esto debería estar en una variable de entorno
const JWT_SECRET = 'un-secreto-muy-seguro-y-dificil-de-adivinar';

// Configuración de la base de datos
const dbConfig = {
    host: process.env.DB_HOST || 'db',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'gestion_dispositivos',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
};

let connection;

async function connectToDatabase(retries = 5) {
    while (retries > 0) {
        try {
            connection = await mysql.createConnection(dbConfig);
            console.log("Conectado exitosamente a la base de datos MySQL.");
            return;
        } catch (err) {
            console.error("Error al conectar a la base de datos:", err);
            retries--;
            console.log(`Reintentos restantes: ${retries}`);
            if (retries === 0) process.exit(1);
            await new Promise(res => setTimeout(res, 5000));
        }
    }
}

// --- AUTENTICACIÓN ---

// Endpoint público para iniciar sesión
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (username === ADMIN_USER.username && password === ADMIN_USER.password) {
        // Si las credenciales son correctas, se crea un token de acceso
        const accessToken = jwt.sign({ username: ADMIN_USER.username }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ accessToken });
    } else {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }
});

// Middleware: "Guardián" para verificar el token en rutas protegidas
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Formato: Bearer TOKEN

    if (token == null) return res.sendStatus(401); // No hay token

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403); // Token inválido o expirado
        req.user = user;
        next(); // El token es válido, continuar
    });
}

// --- Endpoints PROTEGIDOS de la API ---

app.get('/api/dispositivos', authenticateToken, async (req, res) => {
    try {
        const [rows] = await connection.execute('SELECT * FROM dispositivos ORDER BY id DESC');
        res.json(rows);
    } catch (error) {
        console.error("Error en GET /api/dispositivos:", error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.post('/api/dispositivos', authenticateToken, async (req, res) => {
    try {
        const { tipo_dispositivo, marca, modelo, numero_serie, empleado_asignado, fecha_asignacion, estado } = req.body;
        const sql = `INSERT INTO dispositivos (tipo_dispositivo, marca, modelo, numero_serie, empleado_asignado, fecha_asignacion, estado) VALUES (?, ?, ?, ?, ?, ?, ?)`;
        const values = [tipo_dispositivo, marca, modelo, numero_serie, empleado_asignado || null, fecha_asignacion || null, estado];
        const [result] = await connection.execute(sql, values);
        res.status(201).json({ id: result.insertId, ...req.body });
    } catch (error) {
        console.error("Error en POST /api/dispositivos:", error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.put('/api/dispositivos/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { tipo_dispositivo, marca, modelo, numero_serie, empleado_asignado, fecha_asignacion, estado } = req.body;
        const sql = `UPDATE dispositivos SET tipo_dispositivo = ?, marca = ?, modelo = ?, numero_serie = ?, empleado_asignado = ?, fecha_asignacion = ?, estado = ? WHERE id = ?`;
        const values = [tipo_dispositivo, marca, modelo, numero_serie, empleado_asignado || null, fecha_asignacion || null, estado, id];
        const [result] = await connection.execute(sql, values);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Dispositivo no encontrado' });
        res.json({ id, ...req.body });
    } catch (error) {
        console.error(`Error en PUT /api/dispositivos/${req.params.id}:`, error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.delete('/api/dispositivos/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const [result] = await connection.execute('DELETE FROM dispositivos WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Dispositivo no encontrado' });
        res.status(204).send();
    } catch (error) {
        console.error(`Error en DELETE /api/dispositivos/${req.params.id}:`, error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
    await connectToDatabase();
    console.log(`Servidor backend escuchando en el puerto ${PORT}`);
});

