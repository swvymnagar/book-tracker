import express from "express";
import axios from "axios";
import bodyParser from "body-parser";
import pg from "pg";
import path from "path";
import methodOverride from "method-override";

const app = express();
const port = 3000;

const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "book_code",
  password: "jacksparrow2048",
  port: 5432,
});
db.connect();

// Middleware
app.set("view engine", "ejs");
app.set("views", path.join(".", "views"));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(methodOverride("_method"));

function fetchCoverURL({ cover_type, cover_id, size = "M" }) {
  if (!cover_type || !cover_id) return null;
  return `https://covers.openlibrary.org/b/${cover_type}/${encodeURIComponent(
    cover_id
  )}-${size}.jpg`;
}

// Home
app.get("/", async (req, res) => {
  const sort = req.query.sort || "recency";
  let orderBy = "read_date DESC NULLS LAST, created_at DESC";

  if (sort === "rating") orderBy = "rating DESC NULLS LAST, read_date DESC NULLS LAST";
  else if (sort === "title") orderBy = "LOWER(title) ASC";

  try {
    const { rows } = await db.query(`SELECT * FROM books ORDER BY ${orderBy}`);
    const books = rows.map((b) => ({
      ...b,
      cover_url: fetchCoverURL({ cover_type: b.cover_type, cover_id: b.cover_id }),
    }));

    res.render("index", { books, sort });
  } catch (err) {
    console.error("Error Fetching Books:", err);
    res.status(500).render("index", { books: [], sort, error: "Failed to load books" });
  }
});

// Add new book
app.get("/new", (req, res) => res.render("new"));

// Create a new book
app.post("/", async (req, res) => {
  const { title, author, cover_type, cover_id, rating, read_date, notes } = req.body;
  try {
    const q = `
      INSERT INTO books (title, author, rating, notes, read_date, cover_type, cover_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
    `;
    const vals = [title, author, rating || null, notes, read_date || null, cover_type || null, cover_id || null];
    await db.query(q, vals);
    res.redirect("/");
  } catch (err) {
    console.error("Error creating book", err);
    res.status(500).send("Error creating book");
  }
});

// Edit
app.get("/:id/edit", async (req, res) => {
  try {
    const { rows } = await db.query("SELECT * FROM books WHERE id = $1", [req.params.id]);
    if (!rows[0]) return res.status(404).send("Book not found");
    res.render("edit", { book: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error loading edit page");
  }
});

// Update
app.put("/:id", async (req, res) => {
  const { title, author, cover_type, cover_id, rating, read_date, notes } = req.body;
  try {
    const q = `
      UPDATE books
      SET title=$1, author=$2, rating=$3, notes=$4, read_date=$5, cover_type=$6, cover_id=$7
      WHERE id=$8
    `;
    const vals = [title, author, rating || null, notes, read_date || null, cover_type || null, cover_id || null, req.params.id];
    await db.query(q, vals);
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error updating book");
  }
});

// Delete
app.delete("/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM books WHERE id=$1", [req.params.id]);
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error deleting book");
  }
});

app.listen(port, () => console.log(`Server running at http://localhost:${port}`));
