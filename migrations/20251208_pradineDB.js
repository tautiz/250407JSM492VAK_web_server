const path = require('path');
const { ObjectId } = require('mongodb');

const postsBackupPath = path.resolve(__dirname, '..', '..', 'Backups', 'klases_darbas.posts.json');
let rawPosts = [];
try {
    rawPosts = require(postsBackupPath);
} catch (error) {
    rawPosts = [];
}

const normalizePost = (post) => {
    if (!post || typeof post !== 'object') {
        return null;
    }
    const normalized = { ...post };

    if (normalized._id) {
        if (normalized._id.$oid) {
            normalized._id = new ObjectId(normalized._id.$oid);
        } else if (typeof normalized._id === 'string') {
            normalized._id = new ObjectId(normalized._id);
        } else {
            normalized._id = new ObjectId();
        }
    } else {
        normalized._id = new ObjectId();
    }

    if (normalized.slug === undefined || normalized.title === undefined) {
        return null;
    }

    if (typeof normalized.slug !== 'string') {
        normalized.slug = String(normalized.slug);
    }
    normalized.title = String(normalized.title);

    if (normalized.readTime !== undefined) {
        const numericReadTime = Number(normalized.readTime);
        normalized.readTime = Number.isNaN(numericReadTime) ? undefined : numericReadTime;
    }

    if (normalized.date !== undefined) {
        normalized.date = String(normalized.date);
    }

    if (Array.isArray(normalized.comments)) {
        normalized.comments = normalized.comments
            .map((comment) => {
                if (!comment || typeof comment !== 'object') {
                    return null;
                }
                const safeComment = {};
                if (comment.owner !== undefined) {
                    safeComment.owner = String(comment.owner);
                }
                if (comment.text !== undefined) {
                    safeComment.text = String(comment.text);
                }
                if (comment.date !== undefined) {
                    safeComment.date = String(comment.date);
                }
                return safeComment;
            })
            .filter(Boolean);
    }

    return normalized;
};

const preparedPosts = Array.isArray(rawPosts) ? rawPosts.map(normalizePost).filter((post) => post) : [];

const seedUser = {
    _id: new ObjectId('6928a8128d269a4bf67befac'),
    firstName: 'qq',
    lastName: 'aa',
    email: 'tautvydas@dulskis.eu',
    password: '$2b$10$mLp6NhKjpsj7/St20x5zXuo8z3.8reuZZSzSlviCL9KUo0kh2FBBe',
    token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OTBiODg0MWMxMzc1OWJmNjdlY2VkN2UiLCJpYXQiOjE3NjIzNjUyMTMsImV4cCI6MTc2MjM2ODgxM30.U5CgfzHcerAoJM6PqFxEhWAZDaq9knEwWgo-3qtNP6o',
    __v: 0
};

module.exports = {
    async up(db, client) {
        const userValidator = {
            $jsonSchema: {
                bsonType: 'object',
                required: ['firstName', 'lastName', 'email', 'password'],
                properties: {
                    firstName: { bsonType: 'string', description: 'must be a string and is required' },
                    lastName: { bsonType: 'string', description: 'must be a string and is required' },
                    email: { bsonType: 'string', description: 'must be a string and is required' },
                    password: { bsonType: 'string', description: 'must be a string and is required' },
                    token: { bsonType: 'string', description: 'optional authentication token' }
                }
            }
        };

        const postValidator = {
            $jsonSchema: {
                bsonType: 'object',
                required: ['title', 'slug'],
                properties: {
                    title: { bsonType: 'string', description: 'must be a string and is required' },
                    content: { bsonType: 'string', description: 'optional post content' },
                    slug: { bsonType: 'string', description: 'must be a string and is required' },
                    excerpt: { bsonType: 'string', description: 'optional excerpt' },
                    readTime: { bsonType: ['int', 'double'], description: 'optional estimated reading time' },
                    date: { bsonType: 'string', description: 'optional publish date' },
                    comments: {
                        bsonType: 'array',
                        description: 'list of comments',
                        items: {
                            bsonType: 'object',
                            properties: {
                                owner: { bsonType: 'string' },
                                text: { bsonType: 'string' },
                                date: { bsonType: 'string' }
                            }
                        }
                    }
                }
            }
        };

        await db.collection('users').drop().catch(() => {});
        await db.createCollection('users', {
            validator: userValidator,
            validationLevel: 'moderate'
        });
        const userCollection = db.collection('users');
        await userCollection.createIndex({ email: 1 }, { unique: true, name: 'unique_email' });
        await userCollection.insertOne(seedUser);

        await db.collection('posts').drop().catch(() => {});
        await db.createCollection('posts', {
            validator: postValidator,
            validationLevel: 'moderate'
        });
        const postCollection = db.collection('posts');
        await postCollection.createIndex({ slug: 1 }, { unique: true, name: 'unique_slug' });
        if (preparedPosts.length) {
            await postCollection.insertMany(preparedPosts);
        }
    },

    async down(db, client) {
        await db.collection('users').drop().catch(() => {});
        await db.collection('posts').drop().catch(() => {});
    }
};