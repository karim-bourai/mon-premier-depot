require('dotenv').config();

const { sequelize, Voitures, Categories } = require('../models');
const fs = require('fs');
const path = require('path');

const voitures = [
    ['Audi', 'RS7', 2025, 'AUDIRS7', 250, 'Audi RS7 black'],
    ['BMW', 'M5 Competition', 2024, 'BMWM5', 280, 'BMW M5 Competition'],
    ['Mercedes', 'AMG GT 63', 2025, 'AMGGT63', 350, 'Mercedes AMG GT 63'],
    ['Porsche', '911 Turbo S', 2025, 'POR911', 450, 'Porsche 911 Turbo S'],
    ['Lamborghini', 'Urus', 2025, 'LAMURUS', 650, 'Lamborghini Urus'],
    ['Ferrari', 'F8 Tributo', 2023, 'FERF8', 850, 'Ferrari F8 Tributo'],
    ['Range Rover', 'Autobiography', 2025, 'RANGE25', 320, 'Range Rover Autobiography'],
    ['Rolls-Royce', 'Cullinan', 2025, 'ROLLS25', 950, 'Rolls Royce Cullinan'],
    ['Bentley', 'Continental GT', 2025, 'BENTGT', 700, 'Bentley Continental GT'],
    ['Cadillac', 'Escalade', 2025, 'CADESC25', 300, 'Cadillac Escalade']
];

const dossier = path.join(__dirname, '..', 'uploads');

fs.mkdirSync(dossier, { recursive: true });

const headers = {
    'User-Agent': 'LocationAutoStudentProject/1.0'
};

async function chercherPhoto(recherche, reference) {

    const params = new URLSearchParams({
        action: 'query',
        generator: 'search',
        gsrsearch: recherche + ' filetype:bitmap',
        gsrnamespace: '6',
        gsrlimit: '10',
        prop: 'imageinfo',
        iiprop: 'url|mime|extmetadata',
        iiurlwidth: '1200',
        format: 'json',
        formatversion: '2'
    });

    const reponse = await fetch(
        'https://commons.wikimedia.org/w/api.php?' + params,
        { headers, signal: AbortSignal.timeout(20000) }
    );

    if (!reponse.ok) {
        throw new Error('Erreur Wikimedia : ' + reponse.status);
    }

    const resultat = await reponse.json();

    const pages = (resultat.query?.pages || [])
        .sort((a, b) => a.index - b.index);

    for (const page of pages) {

        const info = page.imageinfo?.[0];

        if (!info) continue;

        const licence =
            info.extmetadata?.LicenseShortName?.value || '';

        if (!/^(CC BY(?:-SA)?\s[\d.]+|CC0|Public domain)$/i.test(licence)) {
            continue;
        }

        if (info.mime !== 'image/jpeg') continue;

        const image = await fetch(info.thumburl || info.url, {
            headers,
            signal: AbortSignal.timeout(20000)
        });

        if (!image.ok) continue;

        const nom = reference.toLowerCase() + '.jpg';

        fs.writeFileSync(
            path.join(dossier, nom),
            Buffer.from(await image.arrayBuffer())
        );

        const auteur = (info.extmetadata?.Artist?.value || '')
            .replace(/<[^>]*>/g, '');

        fs.appendFileSync(
            path.join(dossier, 'credits-photos.txt'),
            `${nom}\nAuteur : ${auteur}\nLicence : ${licence}\n${info.extmetadata?.LicenseUrl?.value || ''}\n${info.descriptionurl}\n\n`
        );

        return nom;
    }

    return null;
}

async function run() {

    try {

        await sequelize.authenticate();

        const [categorie] = await Categories.findOrCreate({
            where: { nom: 'Luxe' },
            defaults: {
                nom: 'Luxe',
                description: 'Voitures de luxe et de prestige'
            }
        });

        for (const v of voitures) {

            const [
                marque,
                modele,
                annee,
                immatriculation,
                prix_jour,
                recherche
            ] = v;

            const [voiture] = await Voitures.findOrCreate({
                where: { immatriculation },
                defaults: {
                    marque,
                    modele,
                    annee,
                    prix_jour,
                    categorie_id: categorie.id
                }
            });

            try {

                const photo = await chercherPhoto(
                    recherche,
                    immatriculation
                );

                if (photo) {

                    await voiture.update({ photo });

                    console.log(
                        marque + ' ' + modele + ' : OK avec photo'
                    );

                } else {

                    console.log(
                        marque + ' ' + modele + ' : photo indisponible'
                    );
                }

            } catch (e) {

                console.log(
                    marque + ' : ' + e.message
                );
            }
        }

        console.log('Installation terminee !');

    } catch (e) {

        console.error('Erreur :', e.message);

    } finally {

        await sequelize.close();
    }
}

run();