// The API's answers for the signed-in student, kept only while the app is open (never in browser storage).
let memory = { token: null, resources: {} };

export function remembered(token) {
    if (memory.token !== token) memory = { token, resources: {} };
    return memory.resources;
}

export const remember = (name, resource) => { memory.resources = { ...memory.resources, [name]: resource }; };
export const forgetStudent = () => { memory = { token: null, resources: {} }; };
