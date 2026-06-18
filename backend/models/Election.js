const mongoose = require('mongoose');

const electionSchema = new mongoose.Schema({
    title: {
        type: String,
        default: 'Indian General Election'
    },
    isActive: {
        type: Boolean,
        default: false
    },
    startTime: {
        type: Date,
        default: null
    },
    endTime: {
        type: Date,
        default: null
    }
}, { timestamps: true });

// Always work with a single election document
electionSchema.statics.getInstance = async function () {
    let election = await this.findOne();
    if (!election) {
        election = await this.create({});
    }
    return election;
};

module.exports = mongoose.model('Election', electionSchema);
