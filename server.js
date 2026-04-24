const express = require("express");
const cors = require("cors");

const app = express();

// middleware setup
app.use(cors());
app.use(express.json());

// import the route
const bfhlRoute = require("./routes/bfhl");
app.use("/bfhl", bfhlRoute);

// basic home route just to check if server is running
app.get("/", (req, res) => {
  res.json({ message: "server is up and running!" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
