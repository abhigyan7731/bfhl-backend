const express = require("express");
const router = express.Router();

// helper: check if an edge string is valid like "A->B"
function checkIfValid(str) {
  // first trim any whitespace
  let trimmed = str.trim();

  // must have exactly 4 characters like X->Y
  if (trimmed.length !== 4) return false;

  // check the arrow part
  if (trimmed[1] !== "-" || trimmed[2] !== ">") return false;

  let parent = trimmed[0];
  let child = trimmed[3];

  // both should be uppercase A-Z
  if (parent < "A" || parent > "Z") return false;
  if (child < "A" || child > "Z") return false;

  // self loop is not allowed
  if (parent === child) return false;

  return true;
}

// helper: find depth of a tree (recursive)
function getDepth(treeObj) {
  let keys = Object.keys(treeObj);
  if (keys.length === 0) return 0;

  let maxChildDepth = 0;
  for (let k of keys) {
    let d = getDepth(treeObj[k]);
    if (d > maxChildDepth) {
      maxChildDepth = d;
    }
  }
  return 1 + maxChildDepth;
}

// helper: build a nested tree object from parent-child pairs
function buildTreeObject(root, parentToChildren) {
  let result = {};
  let children = parentToChildren[root] || [];
  for (let ch of children) {
    result[ch] = buildTreeObject(ch, parentToChildren);
  }
  return result;
}

// helper: detect cycle using DFS
function hasCycleInGroup(nodes, adjList) {
  // 0 = unvisited, 1 = in current path, 2 = fully done
  let state = {};
  for (let n of nodes) {
    state[n] = 0;
  }

  function dfs(node) {
    if (state[node] === 1) return true; // found cycle
    if (state[node] === 2) return false;

    state[node] = 1;
    let neighbors = adjList[node] || [];
    for (let nb of neighbors) {
      if (dfs(nb)) return true;
    }
    state[node] = 2;
    return false;
  }

  for (let n of nodes) {
    if (state[n] === 0) {
      if (dfs(n)) return true;
    }
  }
  return false;
}

// helper: find all connected components using BFS (undirected)
function findGroups(allNodes, edges) {
  let visited = new Set();
  let groups = [];

  // build undirected adjacency for grouping
  let undirected = {};
  for (let n of allNodes) {
    undirected[n] = [];
  }
  for (let e of edges) {
    undirected[e.parent].push(e.child);
    undirected[e.child].push(e.parent);
  }

  for (let node of allNodes) {
    if (visited.has(node)) continue;

    // BFS to find this group
    let queue = [node];
    let group = [];
    visited.add(node);

    while (queue.length > 0) {
      let curr = queue.shift();
      group.push(curr);
      for (let neighbor of undirected[curr]) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

// main processing function
function processData(dataArray) {
  let invalidEntries = [];
  let seenEdges = {};
  let duplicateEdges = [];
  let validEdges = []; // { parent, child }

  // step 1: separate valid from invalid, and find duplicates
  for (let item of dataArray) {
    if (typeof item !== "string") {
      invalidEntries.push(String(item));
      continue;
    }

    let trimmed = item.trim();

    // empty string check
    if (trimmed === "") {
      invalidEntries.push(item);
      continue;
    }

    if (!checkIfValid(trimmed)) {
      invalidEntries.push(item);
      continue;
    }

    // it's a valid format edge
    let p = trimmed[0];
    let c = trimmed[3];
    let edgeKey = p + "->" + c;

    if (seenEdges[edgeKey]) {
      // it's a duplicate
      duplicateEdges.push(edgeKey);
    } else {
      seenEdges[edgeKey] = true;
      validEdges.push({ parent: p, child: c });
    }
  }

  // step 2: collect all nodes that appear in valid edges
  let allNodes = new Set();
  for (let e of validEdges) {
    allNodes.add(e.parent);
    allNodes.add(e.child);
  }
  let nodeArray = Array.from(allNodes);

  // step 3: group connected components
  let groups = findGroups(nodeArray, validEdges);

  // step 4: for each group, figure out the tree
  let hierarchies = [];
  let totalTrees = 0;
  let totalCycles = 0;
  let biggestRoot = null;
  let biggestDepth = 0;

  for (let group of groups) {
    let groupSet = new Set(group);

    // get edges for this group only
    let groupEdges = validEdges.filter(
      (e) => groupSet.has(e.parent) && groupSet.has(e.child)
    );

    // build directed adjacency list for this group
    let adjList = {};
    let childrenSet = new Set(); // nodes that appear as children
    let parentMap = {}; // track first parent of each node

    for (let n of group) {
      adjList[n] = [];
    }

    for (let e of groupEdges) {
      // multi-parent check: first parent wins, rest are discarded
      if (parentMap[e.child] === undefined) {
        parentMap[e.child] = e.parent;
        adjList[e.parent].push(e.child);
        childrenSet.add(e.child);
      }
      // silently discard subsequent parents
    }

    // check for cycles in this group
    let cycleFound = hasCycleInGroup(group, adjList);

    if (cycleFound) {
      totalCycles++;

      // find root: node that is not anyone's child
      // if all are children (pure cycle), pick lex smallest
      let possibleRoots = group.filter((n) => !childrenSet.has(n));
      let root;
      if (possibleRoots.length === 0) {
        // pure cycle - pick smallest
        let sorted = [...group].sort();
        root = sorted[0];
      } else {
        let sorted = possibleRoots.sort();
        root = sorted[0];
      }

      hierarchies.push({
        root: root,
        tree: {},
        has_cycle: true,
      });
    } else {
      totalTrees++;

      // find root: node that never appears as a child
      let possibleRoots = group.filter((n) => !childrenSet.has(n));
      let root;
      if (possibleRoots.length === 0) {
        let sorted = [...group].sort();
        root = sorted[0];
      } else {
        let sorted = possibleRoots.sort();
        root = sorted[0];
      }

      // build the nested tree starting from root
      let treeObj = {};
      treeObj[root] = buildTreeObject(root, adjList);

      let depth = getDepth(treeObj);

      let hierarchy = {
        root: root,
        tree: treeObj,
        depth: depth,
      };

      hierarchies.push(hierarchy);

      // track the biggest tree for summary
      if (
        depth > biggestDepth ||
        (depth === biggestDepth &&
          (biggestRoot === null || root < biggestRoot))
      ) {
        biggestDepth = depth;
        biggestRoot = root;
      }
    }
  }

  // build summary
  let summary = {
    total_trees: totalTrees,
    total_cycles: totalCycles,
    largest_tree_root: biggestRoot || (hierarchies.length > 0 ? hierarchies[0].root : ""),
  };

  return {
    hierarchies: hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: duplicateEdges,
    summary: summary,
  };
}

// POST /bfhl
router.post("/", (req, res) => {
  try {
    let body = req.body;

    // check if data field exists
    if (!body || !body.data || !Array.isArray(body.data)) {
      return res.status(400).json({ error: "Missing or invalid 'data' field. It should be an array." });
    }

    let result = processData(body.data);

    // add identity fields -- CHANGE THESE TO YOUR OWN INFO
    let response = {
      user_id: "abhigyan_24042004",
      email_id: "abhigyan.srm@example.com",
      college_roll_number: "RA21XXXXXX",
      ...result,
    };

    return res.json(response);
  } catch (err) {
    console.log("something went wrong:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
