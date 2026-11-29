const express = require("express");
const userRouter = express.Router();
const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const User = require("../models/user");
const USER_SAFE_DATA = "firstName lastName";
//Get all the pending connecion request for the loggedIn user

userRouter.get("/user/requests/received", userAuth, async (req, res) => {
    try {
        const loggedInUser = req.user;
        const connectionRequest = await ConnectionRequest.find({
            toUserId: loggedInUser._id,
            status: "interested",
        }).populate("fromUserId", ["firstName", "lastName"]);
        res.send(connectionRequest)
    }
    catch (err) {
        res.status(404).send("ERROR: " + err.message);
    }
});

userRouter.get("/user/connections", userAuth, async (req, res) => {
    try {
        const loggedUser = req.user;
        const connections = await ConnectionRequest.find({
            $or: [
                { toUserId: loggedUser._id, status: "accepted" },
                { fromUserId: loggedUser._id, status: "accepted" },
            ]
        }).populate("fromUserId", USER_SAFE_DATA).populate("toUserId", USER_SAFE_DATA);
        const data = connections.map((row) => {
            if (row.fromUserId._id.toString() == loggedUser._id.toString()) {
                return row.toUserId;
            }
            return row.fromUserId;
        });
        res.json({ data });
    }
    catch (err) {
        res.status(404).send("ERROR: " + err.message);
    }
});

// Note:
// /feed?page1&limit=10 => first 10 user => .skip(0) &.limit(10).
// /feed?page=2&limit=10 => 11-20 => .skip(10) &.limit(10).
// /feed?page=3&limit=10 =>21-30  => .skip(20) &.limit(10).
// in mongo we have function.
// .skip()=> how many documents do you skip from the first.
//.limit()=> how many documets we want.

userRouter.get("/user/feed", userAuth, async (req, res) => {
    try {
        const loggedUser = req.user;
        const page = parseInt(req.query.page) || 1;
        const limitPage = parseInt(req.query.limit)||10; //10;
        limitPage=limitPage>50?50:limitPage;
        const skipPage = limitPage*(page-1)>0?limitPage*(page-1):0;
        const connectionRequests = await ConnectionRequest.find({
            $or: [{ fromUserId: loggedUser._id }, { toUserId: loggedUser._id }],
        }).select("fromUserId  toUserId");
        const hideUserFromFeed = new Set();
        connectionRequests.forEach((req) => {
            hideUserFromFeed.add(req.fromUserId.toString());
            hideUserFromFeed.add(req.toUserId.toString());
        });
        const feed = await User.find({
            $and: [
                { _id: { $nin: Array.from(hideUserFromFeed) } },
                { _id: { $ne: loggedUser._id } },
            ]
        }).select(USER_SAFE_DATA).skip(skipPage).limit(limitPage);

        res.send(feed);

        const feedUser = await User.find({});
        res.json({ message: `Hello ${loggedUser.firstName}, Welcome in the FEED`, data: feedUser });
    }
    catch (err) {
        res.status(404).json({ message: err });
    }
});
i
module.exports = userRouter;