/**
 * @file academicTerm.controller.js
 * @description HTTP handlers for academic terms (Req 17-18).
 */

const terms = require("../services/academicTerm.service");

const createTerm = async (req, res) => {
  res
    .status(201)
    .json({ success: true, data: await terms.createTerm(req.user, req.body) });
};

const updateTerm = async (req, res) => {
  res.json({
    success: true,
    data: await terms.updateTerm(req.user, req.params.termId, req.body),
  });
};

const listTerms = async (req, res) => {
  res.json({ success: true, data: await terms.listTerms() });
};

const getTerm = async (req, res) => {
  res.json({ success: true, data: await terms.getTerm(req.params.termId) });
};

module.exports = { createTerm, updateTerm, listTerms, getTerm };
