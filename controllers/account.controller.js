const AccountController = {
  signin: (req, res) => {
    const success_message = req.session.success_message;
    delete req.session.success_message;
    res.render("vwAccount/auth/signin", { success_message });
  },
};

export default AccountController;
