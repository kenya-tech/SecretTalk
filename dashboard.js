import { db } from "./firebase.js";

import {
    collection,
    query,
    where,
    onSnapshot
} from 
"https://www.gstatic.com/firebasejs/12.17.0/firebase-firestore.js";

// show user text as text, never as HTML
const esc = (v) => String(v ?? "").replace(/[&<>"']/g,
(c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));




window.loadMessages = function(){


const username = document
.getElementById("username")
.value
.trim();



const messagesDiv = document
.getElementById("messages");


const profileLink = document
.getElementById("profileLink");



if(username === ""){


messagesDiv.innerHTML =
"Enter your username first";


return;

}




profileLink.innerHTML = `

<h3>Your SecretTalk Link:</h3>

<p>

${window.location.origin}/SecretTalk/?user=${encodeURIComponent(username)}

</p>

`;




const messagesQuery = query(

collection(db,"messages"),

where("receiver","==",username)

);




onSnapshot(messagesQuery,(snapshot)=>{


messagesDiv.innerHTML = "";



if(snapshot.empty){


messagesDiv.innerHTML =
"No messages yet";


return;


}




snapshot.forEach((doc)=>{


const data = doc.data();



messagesDiv.innerHTML += `

<div style="
background:#ffeef5;
padding:15px;
margin:10px;
border-radius:15px;
">

<p>${esc(data.text)}</p>

<small>
Anonymous
</small>

</div>

`;



});


});


};
