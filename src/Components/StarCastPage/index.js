import React, { useMemo, useCallback, useState, useEffect } from 'react';
import TabbedComponent from '../Common/TabbedComponent';
import FullPageAssetContainer from '../Common/FullPageAssetContainer';
import LoadingSkeleton from '../Common/MovieHomeSkeleton/LoadingSkeleton';
import './index.css';

import { getEclipsedTrimmedText, showModal } from '../../Utils';
import { fetchArtistDetails, fetchArtistMedia } from '../../Service/artistService';

import { useUserContext } from '../../Context/userContext';
import { useBackArrayContext } from '../../Context/backArrayContext';

import { useNavigate, useParams } from 'react-router-dom';
import { SCREEN_KEYS } from '../../Utils/DataCache';

function StarCastPage() {

    // ---------------- STATE ----------------
    const [relatedItems, setRelatedItems] = useState([]);
    const [artistDetails, setArtistDetails] = useState(null);

    const [isLoading, setIsLoading] = useState(true);
    const [isRelatedItemsLoading, setIsRelatedItemsLoading] = useState(true);

    // ---------------- CONTEXT ----------------
    const { isLoggedIn, userObjectId } = useUserContext();

    const {
        setBackArray,
        backHandlerClicked,
        currentArrayStack,
        setBackHandlerClicked,
        popBackArray
    } = useBackArrayContext();

    // ---------------- NAVIGATION ----------------
    const navigate = useNavigate();
    const { artistId } = useParams();

    // ---------------- HELPERS ----------------

    const formatDate = useCallback((dateInput) => {
        if (!dateInput) return '';

        const date = new Date(dateInput);

        return `${date.getDate()} ${date
            .toLocaleString('en-US', { month: 'short' })
            .toUpperCase()}, ${date.getFullYear()}`;
    }, []);

    const redirectToLogin = useCallback(() => {
        navigate('/login', { state: { from: '/' } });
    }, [navigate]);

    // ---------------- API CALLS ----------------

    const getArtistDetails = useCallback(async (id) => {
        try {
            setIsLoading(true);

            const response = await fetchArtistDetails(id);

            if (response?.isSuccess) {
                setArtistDetails(response.data);
            } else {
                setArtistDetails(null);
            }

        } catch {
            setArtistDetails(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const getRelatedMediaItems = useCallback(async (id) => {
        try {
            setIsRelatedItemsLoading(true);

            const response = await fetchArtistMedia(id);

            if (response?.isSuccess && response?.data?.length) {
                setRelatedItems(response.data);
            } else {
                setRelatedItems([]);
            }

        } catch {
            setRelatedItems([]);
        } finally {
            setIsRelatedItemsLoading(false);
        }
    }, []);

    // ---------------- EVENT HANDLERS ----------------

    const onRelatedItemEnterPress = useCallback((assetData) => {

        if (isLoggedIn && userObjectId) {

            navigate(
                `/detail/${assetData?.categoryId}/${assetData?.mediaId}/${assetData?.webseriesId ?? 0}/1`,
                { replace: false }
            );

        } else {

            showModal(
                'Login',
                'You are not logged in !!',
                [
                    {
                        label: 'Login',
                        action: redirectToLogin,
                        className: 'primary'
                    }
                ]
            );
        }

    }, [isLoggedIn]);

    // ---------------- RENDER FUNCTIONS ----------------

    const renderBiography = useCallback(() => {

        console.log(artistDetails?.biography, "ARTIST BIOGRAPHY RENDER");

        if (!artistDetails?.biography)
            return <div>No Biography found for this artist</div>;

        return (
            <div
                className="star-detail-biography"
                dangerouslySetInnerHTML={{
                    __html: artistDetails.biography
                }}
            />
        );

    }, [artistDetails?.biography]);

    const renderRelatedItems = useCallback(() => {

        if (isRelatedItemsLoading)
            return <div>Loading related items...</div>;

        if (!relatedItems.length)
            return <div>No related items available.</div>;

        return (
            <FullPageAssetContainer
                itemsPerRow={3}
                assets={relatedItems}
                focusKey="AST_CNT_STARCAST_REL"
                onAssetPress={onRelatedItemEnterPress}
            />
        );

    }, [isRelatedItemsLoading, relatedItems]);

    // ---------------- TABS ----------------

    const tabs = useMemo(() => ([
        {
            id: 1,
            name: 'Movies',
            renderContent: renderRelatedItems
        },
        {
            id: 2,
            name: 'Biography',
            renderContent: renderBiography
        }
    ]), [renderRelatedItems, renderBiography]);

    // ---------------- EFFECTS ----------------

    // Load data when artistId changes
    useEffect(() => {

        if (!artistId) return;

        getArtistDetails(artistId);
        getRelatedMediaItems(artistId);

    }, [artistId, getArtistDetails, getRelatedMediaItems]);

    // Back handler register
   useEffect(() => {
        setBackArray(SCREEN_KEYS.HOME.SEE_ALL_HOME_PAGE, true);
    }, []);

    useEffect(() => {
        if (backHandlerClicked && currentArrayStack.length > 0) {
            const backId = currentArrayStack[currentArrayStack.length - 1];

            if (backId === SCREEN_KEYS.HOME.SEE_ALL_HOME_PAGE) {
               navigate(-1);
                popBackArray();
                setBackHandlerClicked(false);
            }
        }
    }, [backHandlerClicked, currentArrayStack]);

    useEffect(() => {
        console.log(artistDetails, "ARTIST DETAILS ReNDER");
    })

    // ---------------- LOADING ----------------

    if (isLoading)
        return <LoadingSkeleton />;

    if (!artistDetails)
        return (
            <div className="star-detail-page center">
                Artist details not found
            </div>
        );

    // ---------------- UI ----------------

    return (

        <div className="star-detail-page">

            {/* LEFT PANEL */}

            <div className="star-detail-left">

                <div
                    className="star-detail-image"
                    style={{
                        backgroundImage: `url(${artistDetails.profileImage})`
                    }}
                />

                {artistDetails.gender &&
                    <Info label="GENDER" value={artistDetails.gender} />}

                {artistDetails.dateOfBirth &&
                    <Info
                        label="BIRTHDAY"
                        value={formatDate(artistDetails.dateOfBirth)}
                    />}

                {artistDetails.age &&
                    <Info label="AGE" value={artistDetails.age} />}

                {artistDetails.category &&
                    <Info label="CATEGORY" value={artistDetails.category} />}

                {artistDetails.placeOfBirth &&
                    <Info label="PLACE OF BIRTH" value={artistDetails.placeOfBirth} />}

                {artistDetails.popularity &&
                    <Info label="POPULARITY" value={artistDetails.popularity} />}

            </div>

            {/* RIGHT PANEL */}

            <div className="star-detail-right">

                <div className="star-detail-right-title-section">

                    <div className="star-detail-title star-detail-bold-text star-detail-text-upper">
                        {artistDetails.displayName}
                    </div>

                    {artistDetails.description &&
                        <div className="star-detail-description">
                            {getEclipsedTrimmedText(
                                artistDetails.description,
                                300
                            )}
                        </div>
                    }

                </div>

                <div className="star-detail-right-content-section">

                    <TabbedComponent
                        tabs={tabs}
                        focusKey="FOCUS_TAB"
                    />

                </div>

            </div>

        </div>
    );
}

// ---------------- SMALL OPTIMIZED COMPONENT ----------------

const Info = React.memo(({ label, value }) => (

    <div className="star-detail-left-information-section">

        <span className="star-detail-bold-text star-detail-light-text">
            {label}
        </span>

        <span className="star-detail-text-upper">
            {value}
        </span>

    </div>

));

export default React.memo(StarCastPage);
