
require('dotenv').config();

const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT)
});

rl.question('Enter admin name: ', (name) => {
  rl.question('Enter admin email: ', (email) => {
    rl.question('Enter admin password: ', async (password) => {
      if (!name.trim() || !email.trim() || password.length < 6) {
        console.log('Please enter valid details. Password must be at least 6 characters.');
        rl.close();
        db.end();
        return;
      }

      try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
          INSERT INTO users (name, email, password, role)
          VALUES (?, ?, ?, 'admin')
        `;

        db.query(
          sql,
          [name.trim(), email.trim().toLowerCase(), hashedPassword],
          (err) => {
            if (err) {
              console.log('Error:', err.code || err.message);
            } else {
              console.log('Admin account created successfully!');
            }

            rl.close();
            db.end();
          }
        );
      } catch (error) {
        console.log('Error:', error.message);
        rl.close();
        db.end();
      }
    });
  });
});
