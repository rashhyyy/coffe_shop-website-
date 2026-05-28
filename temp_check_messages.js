const db = require('./config/db');

db.query("SHOW TABLES LIKE 'messages'", (err, results) => {
  if (err) {
    console.error('table check err', err);
    process.exit(1);
  }
  console.log('table exists:', results.length > 0);
  if (results.length === 0) {
    db.query(`CREATE TABLE messages (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255), email VARCHAR(255), subject VARCHAR(255), message TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`, (err) => {
      if (err) {
        console.error('create table err', err);
        process.exit(1);
      }
      console.log('created messages table');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});