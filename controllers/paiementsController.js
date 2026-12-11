const { Paiements, Reservations } = require('../models');
const { matchedData } = require('express-validator');

exports.getTous = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limite = Math.min(100, Math.max(1, parseInt(req.query.limite, 10) || 10));

    const where = req.nomRole === 'administrateur'
      ? {}
      : { utilisateur_id: req.utilisateur.id };

    const r = await Paiements.findAndCountAll({
      include: [{
        model: Reservations,
        where: where,
        required: true
      }],
      limit: limite,
      offset: (page - 1) * limite,
      order: [['id', 'DESC']]
    });

    res.json({
      total: r.count,
      page,
      totalPages: Math.max(1, Math.ceil(r.count / limite)),
      donnees: r.rows
    });

  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.getUn = async (req, res) => {
  try {
    const p = await Paiements.findByPk(req.params.id);

    if (!p) {
      return res.status(404).json({
        message: 'Paiement introuvable'
      });
    }

    const reservation = await Reservations.findByPk(p.reservation_id);

    if (req.nomRole !== 'administrateur' &&
        (!reservation || reservation.utilisateur_id !== req.utilisateur.id)) {
      return res.status(403).json({
        message: 'Acces refuse'
      });
    }

    res.json(p);

  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.ajouter = async (req, res) => {
  try {
    const data = matchedData(req, { locations: ['body'] });

    if (!(await Reservations.findByPk(data.reservation_id))) {
      return res.status(404).json({
        message: 'Reservation introuvable'
      });
    }

    const p = await Paiements.create(data);
    res.status(201).json(p);

  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};

exports.modifier = async (req, res) => {
  try {
    const p = await Paiements.findByPk(req.params.id);

    if (!p) {
      return res.status(404).json({
        message: 'Paiement introuvable'
      });
    }

    const data = matchedData(req, { locations: ['body'] });

    if (data.reservation_id &&
        !(await Reservations.findByPk(data.reservation_id))) {
      return res.status(404).json({
        message: 'Reservation introuvable'
      });
    }

    await p.update(data);
    res.json(p);

  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};

exports.supprimer = async (req, res) => {
  try {
    const p = await Paiements.findByPk(req.params.id);

    if (!p) {
      return res.status(404).json({
        message: 'Paiement introuvable'
      });
    }

    await p.destroy();

    res.json({ message: 'Paiement supprime' });

  } catch (e) {
    res.status(400).json({ message: e.message });
  }
};