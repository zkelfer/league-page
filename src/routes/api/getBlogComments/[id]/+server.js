import contentful from 'contentful';
import { json, error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';


export async function GET({params}) {
    if(!env.CONTENTFUL_CLIENT_ACCESS_TOKEN) {
        throw error(500, "Missing CONTENTFUL_CLIENT_ACCESS_TOKEN, go to https://github.com/nmelhado/league-page/blob/master/TRAINING_WHEELS.md#iii-add-a-blog for directions to add it");
    }
    const client = contentful.createClient({
        // This is the space ID. A space is like a project folder in Contentful terms
        space: env.CONTENTFUL_SPACE,
        // This is the access token for this space. Normally you get both ID and the token in the Contentful web app
        accessToken: env.CONTENTFUL_CLIENT_ACCESS_TOKEN
    });
    const blogID = params.id;
	const data = await client.getEntries({content_type: 'blog_comment','fields.blogID': blogID})
        .catch(e => {
            console.error(e);
            throw error(500, "Problem retrieving blog comments");
        });

    return json(data);
}