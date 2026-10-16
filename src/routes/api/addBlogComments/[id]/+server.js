import { createClient } from 'contentful-management';
import { json, error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

import { getLeagueTeamManagers } from "#lib/utils/helper";

const lang = "en-US";

export async function POST({request, params}) {
    const client = createClient(
        {
            // This is the access token for this space. Normally you get the token in the Contentful web app
            accessToken: env.CONTENTFUL_ACCESS_TOKEN,
        },
        {
            type: 'plain',
            defaults: { spaceId: env.CONTENTFUL_SPACE, environmentId: 'master' },
        }
    );

    const authorID = params.id;
    const {comment, postID} = await request.json();

    if (!comment || typeof comment !== 'string' || comment.trim().length === 0) {
        throw error(400, "Comment is required");
    }
    if (!postID || typeof postID !== 'string') {
        throw error(400, "Post ID is required");
    }

    const leagueTeamManagers = await getLeagueTeamManagers();

    const author = validateID(leagueTeamManagers, authorID);

    if(!author) {
        throw error(400, "Invalid author");
    }

    // Strip HTML tags to prevent stored XSS
    const sanitizedComment = comment.trim().replace(/<[^>]*>/g, '');

    let fields = {
        "blogID": {},
        "comment": {},
        "author": {}
    };

    fields.blogID[lang] = postID;
    fields.comment[lang] = sanitizedComment;
    fields.author[lang] = author;

    const draft = await client.entry.create({contentTypeId: 'blog_comment'}, {fields})
        .catch(e => {
            console.error(e);
            throw error(500, "Problem adding comment");
        });

    const newComment = await client.entry.publish({entryId: draft.sys.id}, draft)
        .catch((e) => {
            console.error(e);
            throw error(500, "Problem publishing comment");
        });

    // remove lang constraint
    newComment.fields.blogID = postID;
    newComment.fields.comment = sanitizedComment;
    newComment.fields.author = author;

    return json(newComment);
}

const validateID = (leagueTeamManagers, authorID) => {
    if(leagueTeamManagers.users[authorID]) {
        return leagueTeamManagers.users[authorID].user_name.toLowerCase();
    }

    return false;
}