import { API } from "../Api/constants";
import { fetchData, postData } from "../Api/apiService";

const ThrowError = (functionName, error) => {
    // toast.error(`Error in ${functionName}: ${error.message || error}`);
    console.error(`Api Error in ${functionName}: ${error.message || error}`);
    throw new Error(error.message || error);
};

export const fetchArtistDetails = async (artistId) => {
    try {
        if(!artistId || artistId == 0 || !typeof(artistId) === 'number'){
            throw new Error('artist id is inValid')
        }
        const response = await fetchData(
           API.ARTIST_INFO.GET_ARTIST_DETAILS(artistId)
        );
        return response || null;
    } catch (error) {
        return ThrowError("fetchArtistDetails", error);
    }
};

export const fetchArtistMedia = async (artistId) => {
    try {
        if(!artistId || artistId == 0 || !typeof(artistId) === 'number'){
            throw new Error('artist id is inValid')
        }
        const response = await fetchData(
           API.ARTIST_INFO.GET_ARTIST_MEDIA(artistId)
        );
        return response || null;
    } catch (error) {
        return ThrowError("fetchArtistMedia", error);
    }
};