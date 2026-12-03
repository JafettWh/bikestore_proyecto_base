const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    // MySQL 8.4 uses caching_sha2_password; allow key retrieval on the private Compose network.
    allowPublicKeyRetrieval: true
});

module.exports = pool;